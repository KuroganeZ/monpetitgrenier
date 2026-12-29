<# Test d'intégration Windows : appelle le vrai backup.ps1 dans un processus
  Windows PowerShell, avec ssh/scp simulés dans sa session. Aucun NAS, aucun
  planificateur et aucune configuration User ne sont modifiés.
#>
[CmdletBinding()]
param([string]$Scenario='', [string]$FixtureRoot='')

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$backup = Join-Path $root 'backup.ps1'

if ($Scenario) {
  $global:R36Fixture = $FixtureRoot
  $global:R36Scenario = $Scenario
  $global:R36Remote = Join-Path $FixtureRoot 'source'
  $global:R36Local = Join-Path $FixtureRoot 'destination avec espaces'
  $global:R36Dump = 'monpetitgrenier-20261229-200000.sql.gz'
  $global:R36Trace = Join-Path $FixtureRoot 'transport.log'
  $global:R36Stage = $null
  $global:R36Batch = 0
  $global:R36Records = @((Get-Content -Raw (Join-Path $FixtureRoot 'records.json') | ConvertFrom-Json))
  $env:MPG_BACKUP_NAS_HOST = 'test@r36.invalid'
  $env:MPG_BACKUP_REMOTE_DIR = '/fixture/mpg'
  function global:Trace-R36($Text) { Add-Content -LiteralPath $global:R36Trace -Value $Text }
  function global:ssh {
    $cmd = [string]$args[-1]
    if ($args -notcontains 'test@r36.invalid') { throw 'SSH must use fixture host' }
    $global:LASTEXITCODE = 0
    if ($cmd -match '^rm -f -- ') {
      Trace-R36 'cleanup'
      if ($global:R36Scenario -eq 'cleanup-failure') { $global:LASTEXITCODE=7; return }
      if (-not $global:R36Stage) { throw 'no private stage to clean' }
      foreach ($p in @(Get-ChildItem -LiteralPath $global:R36Stage -File)) { Remove-Item -LiteralPath $p.FullName -Force }
      Remove-Item -LiteralPath $global:R36Stage
      $global:R36Stage=$null
      return
    }
    if ($cmd -notmatch '^echo ([A-Za-z0-9+/=]+) \| base64 -d \| bash$') { throw 'unknown SSH invocation' }
    $payload = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Matches[1]))
    if ($payload -notmatch 'ASSET_SOURCE_B64=''[A-Za-z0-9+/=]+''') { throw 'manifest source missing' }
    if ($payload -match 'ASSET_NAMES=''([^'']+)''') {
      $names = $Matches[1].Split(' ')
      if ($names.Count -gt 24 -or $payload -notmatch 'docker exec --user 1001:1001') { throw 'invalid private export' }
      Trace-R36 ('export=' + ($names -join ','))
      if ($global:R36Scenario -eq 'export-failure') { $global:LASTEXITCODE=7; return }
      $global:R36Batch++
      $id = '{0:x8}' -f $global:R36Batch
      $global:R36Stage=Join-Path $global:R36Fixture "remote-stage-$id"
      New-Item -ItemType Directory -Path $global:R36Stage | Out-Null
      foreach ($name in $names) {
        if ($name -cnotmatch '^(?:[a-z0-9_-]+\.pdf|guide-[a-f0-9]{64}\.webp)$') { throw 'unexpected filename' }
        Copy-Item -LiteralPath (Join-Path $global:R36Remote $name) -Destination (Join-Path $global:R36Stage $name)
      }
      "STAGE=/tmp/mpg-backup-assets.$id"
      return
    }
    Trace-R36 'restore-dump'
    if (-not $payload.Contains('GameRulebook') -or -not $payload.Contains('RulesGuide') -or
        -not $payload.Contains('docker exec -i --user 1001:1001')) { throw 'restored DB references or owner UID absent' }
    if ($global:R36Scenario -eq 'missing-reference') {
      'ECHEC stockage prive : fichier reference absent'
      $global:LASTEXITCODE=8
      return
    }
    "ASSET-COUNT=$($global:R36Records.Count)"
    foreach ($r in $global:R36Records) { "ASSET=$($r.Name):$($r.Bytes):$($r.Sha)" }
    if ($global:R36Scenario -ne 'truncated-manifest') { 'ASSET-END=1' }
    $p = Join-Path $global:R36Remote $global:R36Dump
    "DUMP=$((Get-Item -LiteralPath $p).Length):$((Get-FileHash -LiteralPath $p).Hash.ToLowerInvariant())"
    "FICHIER=/fixture/mpg/backups/$global:R36Dump"
  }
  function global:scp {
    $from=[string]$args[-2]; $to=[string]$args[-1]
    $global:LASTEXITCODE=0
    $name = ($from -split '/')[-1]
    Trace-R36 "copy=$name"
    if ($from -match '^test@r36.invalid:/fixture/mpg/backups/') {
      $src=Join-Path $global:R36Remote $name
    } elseif ($from -match '^test@r36.invalid:/tmp/mpg-backup-assets\.[a-z0-9]{8}/' -and $global:R36Stage) {
      $src=Join-Path $global:R36Stage $name
    } else { throw 'direct or unapproved SCP source' }
    Copy-Item -LiteralPath $src -Destination $to
    if ($global:R36Scenario -eq 'corrupt-copy' -and $name.EndsWith('.webp')) {
      [IO.File]::AppendAllText($to,'corrupt')
    }
    if ($global:R36Scenario -eq 'copy-failure' -and $name.EndsWith('.webp')) { $global:LASTEXITCODE=1 }
  }

  # Appel identique à la tâche historique (redirection de toute la sortie et
  # transmission du code de sortie au planificateur), destination fictive.
  & $backup -LocalDir $global:R36Local -Keep 1 *> (Join-Path $FixtureRoot 'backup.log')
  exit $LASTEXITCODE
}

function Assert-Test($Condition, [string]$Message) {
  if (-not $Condition) { throw "TEST ECHEC : $Message" }
}
function Write-Bytes([string]$Path, [string]$Text) {
  [IO.File]::WriteAllBytes($Path,[Text.Encoding]::UTF8.GetBytes($Text))
}
function SHA([string]$Path) { (Get-FileHash -LiteralPath $Path -Algorithm SHA256).Hash.ToLowerInvariant() }

$fixture = Join-Path ([IO.Path]::GetTempPath()) ('mpg-r36-integration-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $fixture | Out-Null
try {
  $dump='monpetitgrenier-20261229-200000.sql.gz'
  $old='monpetitgrenier-20261228-200000.sql.gz'
  $newAsset='guide-' + ('b' * 64) + '.webp'
  $existingAsset='guide-' + ('a' * 64) + '.webp'
  $scenarios=@('success','collision','corrupt-copy','copy-failure','missing-reference','truncated-manifest','export-failure','cleanup-failure','batch')
  foreach ($scenarioName in $scenarios) {
    $dir=Join-Path $fixture $scenarioName
    $src=Join-Path $dir 'source'
    $dst=Join-Path $dir 'destination avec espaces'
    $books=Join-Path $dst 'livrets'
    New-Item -ItemType Directory -Path $src,$books -Force | Out-Null
    Write-Bytes (Join-Path $src $dump) 'synthetic verified postgres dump'
    Write-Bytes (Join-Path $dst $old) 'previous dump'
    (Get-Item -LiteralPath (Join-Path $dst $old)).LastWriteTime = (Get-Date).AddDays(-1)
    Write-Bytes (Join-Path $dst "$old.assets.manifest") 'previous receipt'
    Write-Bytes (Join-Path $src $existingAsset) 'old asset content'
    Write-Bytes (Join-Path $src $newAsset) 'new asset content'
    Write-Bytes (Join-Path $src 'rulebook.pdf') 'new rulebook content'
    Write-Bytes (Join-Path $books 'removed-on-server.pdf') 'retained historical copy'
    Copy-Item -LiteralPath (Join-Path $src $existingAsset) -Destination (Join-Path $books $existingAsset)
    if ($scenarioName -eq 'collision') { Write-Bytes (Join-Path $books $existingAsset) 'conflicting local content' }
    $previousHash=SHA (Join-Path $books $existingAsset)
    if ($scenarioName -eq 'batch') {
      for ($i=0; $i -lt 25; $i++) {
        $n='guide-' + ('{0:x64}' -f $i) + '.webp'
        Write-Bytes (Join-Path $src $n) "sample $i"
      }
    }
    $records=@(Get-ChildItem -LiteralPath $src -File | Where-Object { $_.Extension -in @('.pdf','.webp') } | Sort-Object Name |
      ForEach-Object { [pscustomobject]@{Name=$_.Name;Bytes=$_.Length;Sha=(SHA $_.FullName)} })
    ConvertTo-Json -InputObject $records -Compress | Set-Content -LiteralPath (Join-Path $dir 'records.json') -Encoding UTF8

    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $PSCommandPath -Scenario $scenarioName -FixtureRoot $dir
    $code=$LASTEXITCODE
    $valid = $scenarioName -in @('success','batch')
    if (($valid -and $code -ne 0) -or (-not $valid -and $code -ne 1)) {
      Get-Content -LiteralPath (Join-Path $dir 'backup.log') | Write-Host
      throw "TEST ECHEC : $scenarioName, exit=$code"
    }
    Assert-Test ((SHA (Join-Path $books $existingAsset)) -eq $previousHash) "$scenarioName did not replace existing"
    Assert-Test (Test-Path -LiteralPath (Join-Path $books 'removed-on-server.pdf')) "$scenarioName preserved historical asset"
    Assert-Test ((Test-Path -LiteralPath (Join-Path $dst "$dump.assets.manifest")) -eq $valid) "$scenarioName receipt"
    Assert-Test ((Test-Path -LiteralPath (Join-Path $dst $old)) -ne $valid) "$scenarioName rotation gated on verified success"
    Assert-Test (@(Get-ChildItem -LiteralPath $books,$dst -Directory -Force | Where-Object { $_.Name -like '.mpg-copy-*' }).Count -eq 0) "$scenarioName cleaned local copies"
    if ($valid) {
      # Restauration synthétique à partir du SEUL backup local, empreintes et
      # noms exacts ; aucune relecture du NAS n'est nécessaire.
      $restore=Join-Path $dir 'restored'
      New-Item -ItemType Directory -Path $restore | Out-Null
      foreach ($record in $records) {
        Copy-Item -LiteralPath (Join-Path $books $record.Name) -Destination $restore
        Assert-Test ((SHA (Join-Path $restore $record.Name)) -eq $record.Sha) "restore $($record.Name)"
      }
      $trace=Get-Content -LiteralPath (Join-Path $dir 'transport.log')
      Assert-Test ($trace -notcontains "copy=$existingAsset") 'existing asset skipped'
      Assert-Test (($trace | Where-Object { $_ -eq 'cleanup' } | Measure-Object).Count -eq $(if($scenarioName -eq 'batch'){2}else{1})) 'remote cleanup per batch'
      Assert-Test ((SHA (Join-Path $dst $dump)) -eq (SHA (Join-Path $src $dump))) 'dump hash'
      if ($scenarioName -eq 'success') {
        $before=$trace.Count
        & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $PSCommandPath -Scenario $scenarioName -FixtureRoot $dir
        Assert-Test ($LASTEXITCODE -eq 0) 'second backup idempotent'
        $trace2=Get-Content -LiteralPath (Join-Path $dir 'transport.log')
        Assert-Test ($trace2.Count -eq ($before+1)) 'second backup no SCP nor export'
      }
    } elseif ($scenarioName -in @('corrupt-copy','copy-failure','export-failure','collision')) {
      Assert-Test (-not (Test-Path -LiteralPath (Join-Path $books $newAsset))) "$scenarioName no partial publish"
    }
    if ($scenarioName -ne 'cleanup-failure') {
      Assert-Test (@(Get-ChildItem -LiteralPath $dir -Directory | Where-Object { $_.Name -like 'remote-stage-*' }).Count -eq 0) "$scenarioName cleaned remote stage"
    }
    Write-Host "OK $scenarioName"
  }
  Write-Host 'PASS : Windows PowerShell backup.ps1, 9 scénarios + rejeu.'
} finally {
  # Répertoire de fixture créé ci-dessus, sous TEMP, nom unique ; aucun
  # autre chemin ni aucune donnée réelle ne sont nettoyés.
  $resolved = (Get-Item -LiteralPath $fixture -ErrorAction Stop).FullName
  $temp = [IO.Path]::GetFullPath([IO.Path]::GetTempPath()).TrimEnd('\') + '\'
  if ($resolved.StartsWith($temp,[StringComparison]::OrdinalIgnoreCase) -and
      (Split-Path $resolved -Leaf) -match '^mpg-r36-integration-[a-f0-9]{32}$') {
    Remove-Item -LiteralPath $resolved -Recurse -Force
  } else { throw 'Refusing to delete unknown fixture path' }
}
