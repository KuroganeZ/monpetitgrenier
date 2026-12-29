# Fonctions locales Windows. Pas de dépendance à Node, Python ou tar sur
# le PC : la tâche existante continue à exécuter Windows PowerShell 5.1.
$script:PrivateAssetPattern = '^(?:[a-z0-9_-]{1,128}\.pdf|guide-[a-f0-9]{64}\.webp)$'
$script:RemoteStagePattern = '^/tmp/mpg-backup-assets\.[A-Za-z0-9]{8}$'

function Read-VerifiedBackupManifest($Lines) {
  $counts = @($Lines | Where-Object { $_ -clike 'ASSET-COUNT=*' })
  $ends = @($Lines | Where-Object { $_ -clike 'ASSET-END=*' })
  $dumps = @($Lines | Where-Object { $_ -clike 'DUMP=*' })
  $paths = @($Lines | Where-Object { $_ -clike 'FICHIER=*' })
  if ($counts.Count -ne 1 -or $counts[0] -cnotmatch '^ASSET-COUNT=([0-9]+)$') {
    throw 'Manifeste du stockage privé absent ou invalide.'
  }
  $count = [long]$Matches[1]
  if ($ends.Count -ne 1 -or $ends[0] -cne 'ASSET-END=1') { throw 'Manifeste incomplet.' }
  if ($dumps.Count -ne 1 -or $dumps[0] -cnotmatch '^DUMP=([1-9][0-9]*):([a-f0-9]{64})$') {
    throw 'Empreinte du dump absente ou invalide.'
  }
  $dump = [pscustomobject]@{ Bytes = [long]$Matches[1]; Sha = $Matches[2] }
  if ($paths.Count -ne 1 -or $paths[0] -cnotmatch '^FICHIER=(/[A-Za-z0-9._/-]+/monpetitgrenier-[0-9]{8}-[0-9]{6}\.sql\.gz)$' -or
      $Matches[1] -match '(^|/)\.\.?(/|$)') { throw 'Chemin du dump invalide.' }
  # Le second -match ci-dessus peut écraser les captures : découpage constant.
  $dumpPath = $paths[0].Substring('FICHIER='.Length)
  $records = [System.Collections.Generic.List[object]]::new()
  $seen = [System.Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
  foreach ($line in @($Lines | Where-Object { $_ -clike 'ASSET=*' })) {
    if ($line -cnotmatch '^ASSET=([^:]+):([1-9][0-9]*):([a-f0-9]{64})$') { throw 'Entrée de manifeste invalide.' }
    $name = $Matches[1]; $bytes = [long]$Matches[2]; $sha = $Matches[3]
    if ($name -cnotmatch $script:PrivateAssetPattern -or $name -cmatch '^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])\.pdf$' -or -not $seen.Add($name) -or
        ($name.EndsWith('.webp') -and $bytes -gt 8MB)) { throw 'Nom, taille ou doublon dans le manifeste.' }
    $records.Add([pscustomobject]@{ Name = $name; Bytes = $bytes; Sha = $sha })
  }
  if ($records.Count -ne $count) { throw 'Nombre de fichiers différent du manifeste.' }
  return [pscustomobject]@{ Dump = $dump; DumpPath = $dumpPath; Assets = $records.ToArray() }
}

function Assert-VerifiedBackupFile([string]$Path, $Expected) {
  $info = Get-Item -LiteralPath $Path -Force -ErrorAction Stop
  if ($info.PSIsContainer -or ($info.Attributes -band [IO.FileAttributes]::ReparsePoint) -or
      $info.Length -ne $Expected.Bytes -or
      (Get-FileHash -LiteralPath $Path -Algorithm SHA256 -ErrorAction Stop).Hash.ToLowerInvariant() -cne $Expected.Sha) {
    throw "Empreinte ou type inattendu (aucun remplacement) : $($info.Name)"
  }
}

function New-BackupCopyStage([string]$Parent) {
  $base = (Get-Item -LiteralPath $Parent -ErrorAction Stop).FullName
  $stage = Join-Path $base ('.mpg-copy-' + [Guid]::NewGuid().ToString('N'))
  # Le nom aléatoire sous le dossier de destination garde le même volume
  # pour la publication atomique. La tâche tourne avec les ACL du compte.
  New-Item -ItemType Directory -Path $stage -ErrorAction Stop | Out-Null
  return $stage
}

function Remove-BackupCopyStage([string]$Stage) {
  # Uniquement le répertoire unique de ce transfert et ses fichiers, sans
  # suppression récursive et sans suivre de point de réanalyse.
  if ((Split-Path $Stage -Leaf) -cnotmatch '^\.mpg-copy-[a-f0-9]{32}$') { throw 'Dossier local de transfert inattendu.' }
  $stageInfo = Get-Item -LiteralPath $Stage -Force -ErrorAction Stop
  if (-not $stageInfo.PSIsContainer -or ($stageInfo.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'Dossier local de transfert non régulier.'
  }
  foreach ($entry in @(Get-ChildItem -LiteralPath $Stage -Force -ErrorAction Stop)) {
    if ($entry.PSIsContainer -or ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
      throw 'Élément inattendu dans le dossier local de transfert ; nettoyage manuel nécessaire.'
    }
    Remove-Item -LiteralPath $entry.FullName -Force -ErrorAction Stop
  }
  Remove-Item -LiteralPath $Stage -ErrorAction Stop
}

function Publish-VerifiedBackupFile([string]$Source, [string]$Destination, $Expected) {
  Assert-VerifiedBackupFile $Source $Expected
  # File.Move à deux arguments NE remplace JAMAIS une destination existante.
  # Vérification également en cas de copie par un second backup concurrent.
  try { [IO.File]::Move($Source, $Destination) }
  catch {
    if (-not (Test-Path -LiteralPath $Destination)) { throw }
    Assert-VerifiedBackupFile $Destination $Expected
  }
}

function Copy-VerifiedBackupFile([string]$RemotePath, [string]$LocalDir, [string]$Name, $Expected) {
  $target = Join-Path $LocalDir $Name
  if (Test-Path -LiteralPath $target) {
    Assert-VerifiedBackupFile $target $Expected
    return
  }
  $stage = New-BackupCopyStage $LocalDir
  try {
    $incoming = Join-Path $stage $Name
    scp -O -q -P $Port "${NasHost}:$RemotePath" "$incoming" 2>$null
    if ($LASTEXITCODE) { throw "Copie SCP impossible : $Name" }
    Publish-VerifiedBackupFile $incoming $target $Expected
  } finally { Remove-BackupCopyStage $stage }
}

function Copy-PrivateBackupAssets($Assets, [string]$BooksDir, [string]$SourceB64) {
  $missing = [System.Collections.Generic.List[object]]::new()
  foreach ($record in $Assets) {
    $target = Join-Path $BooksDir $record.Name
    if (Test-Path -LiteralPath $target) {
      Assert-VerifiedBackupFile $target $record
    } else { $missing.Add($record) }
  }
  $exportScript = (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'backup-assets-export.sh')) -replace "`r", ""
  for ($offset = 0; $offset -lt $missing.Count; $offset += 24) {
    $batch = @($missing | Select-Object -Skip $offset -First 24)
    $names = ($batch | ForEach-Object { $_.Name }) -join ' '
    # Noms strictement contrôlés par Read-VerifiedBackupManifest.
    $payload = "ASSET_SOURCE_B64='$SourceB64'`nASSET_NAMES='$names'`n" + $exportScript
    $encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($payload))
    $lines = @(ssh -p $Port -o ConnectTimeout=10 $NasHost "echo $encoded | base64 -d | bash" 2>$null)
    $remoteExit = $LASTEXITCODE
    $stageLines = @($lines | Where-Object { $_ -clike 'STAGE=*' })
    if ($stageLines.Count -ne 1) { throw 'Export privé refusé ou chemin de transfert absent.' }
    $remoteStage = $stageLines[0].Substring('STAGE='.Length)
    if ($remoteStage -cnotmatch $script:RemoteStagePattern) { throw 'Chemin de transfert distant invalide.' }
    try {
      if ($remoteExit) { throw 'Export privé échoué.' }
      foreach ($record in $batch) {
        Copy-VerifiedBackupFile "$remoteStage/$($record.Name)" $BooksDir $record.Name $record
      }
    } finally {
      # Pas de rm récursif : exclusivement les fichiers du lot et son dossier
      # privé créé par mktemp. Un échec de nettoyage est aussi signalé.
      $files = ($batch | ForEach-Object { "'$remoteStage/$($_.Name)'" }) -join ' '
      ssh -p $Port -o ConnectTimeout=10 $NasHost "rm -f -- $files && rmdir -- '$remoteStage'" 2>$null | Out-Null
      if ($LASTEXITCODE) { throw 'Nettoyage distant du dossier privé de transfert impossible.' }
    }
  }
  # Contrôle final : toutes les entrées, y compris les anciennes copies.
  foreach ($record in $Assets) {
    Assert-VerifiedBackupFile (Join-Path $BooksDir $record.Name) $record
  }
  return $missing.Count
}

function Write-BackupManifestReceipt([string]$LocalDir, [string]$DumpName, $Manifest) {
  $stage = New-BackupCopyStage $LocalDir
  $name = "$DumpName.assets.manifest"
  try {
    $temp = Join-Path $stage $name
    $lines = @("DUMP=$($Manifest.Dump.Bytes):$($Manifest.Dump.Sha)") +
      @($Manifest.Assets | ForEach-Object { "ASSET=$($_.Name):$($_.Bytes):$($_.Sha)" })
    [IO.File]::WriteAllText($temp, (($lines -join "`n") + "`n"), [Text.UTF8Encoding]::new($false))
    $expected = [pscustomobject]@{
      Bytes = (Get-Item -LiteralPath $temp).Length
      Sha = (Get-FileHash -LiteralPath $temp -Algorithm SHA256).Hash.ToLowerInvariant()
    }
    Publish-VerifiedBackupFile $temp (Join-Path $LocalDir $name) $expected
  } finally { Remove-BackupCopyStage $stage }
}
