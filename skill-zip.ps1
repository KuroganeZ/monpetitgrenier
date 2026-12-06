<#
.SYNOPSIS
  Fabrique le zip du skill « guide-regles-mpg » à envoyer dans Claude,
  depuis docs/skill-guide-regles-mpg, et dit s'il faut le renvoyer.

.DESCRIPTION
  Le skill vit dans le dépôt, mais Claude n'en voit que la copie envoyée
  à la main (claude.ai → Personnaliser → Skills). À lancer après
  chaque PR qui touche au skill ou au format du guide.

  1. Vérifie le skill : son en-tête (name: guide-regles-mpg), et
     check_guide.py, qui doit accepter les guides de test de l'app
     (e2e/fixtures). Python absent : cette vérification est sautée, la CI
     la fait de toute façon.
  2. Écrit le zip : un dossier guide-regles-mpg/ avec SKILL.md et
     scripts/, la forme qu'attend l'envoi d'un skill.
  3. Compare avec la copie installée sur ce PC, si l'app Claude en a une :
     « déjà à jour » ou « à renvoyer ».

.EXAMPLE
  .\skill-zip.ps1
  .\skill-zip.ps1 -Destination C:\Temp\guide-regles-mpg.zip
#>
[CmdletBinding()]
param(
  [string]$Destination = (Join-Path $env:USERPROFILE 'Downloads\guide-regles-mpg.zip')
)

$ErrorActionPreference = 'Stop'
$name   = 'guide-regles-mpg'
$source = Join-Path $PSScriptRoot 'docs\skill-guide-regles-mpg'

function Write-Ok($m)   { Write-Host "  OK  $m" -ForegroundColor Green }
function Write-Warn($m) { Write-Host "  !   $m" -ForegroundColor Yellow }
function Stop-Script($m) { Write-Host "  ERREUR  $m" -ForegroundColor Red; exit 1 }

Write-Host "Skill $name"

# --- 1. Vérifications ------------------------------------------------------

$skillMd = Join-Path $source 'SKILL.md'
if (-not (Test-Path $skillMd)) { Stop-Script "introuvable : $skillMd" }
$head = Get-Content $skillMd -TotalCount 5 -Encoding UTF8
if ($head[0] -ne '---' -or -not ($head -contains "name: $name")) {
  Stop-Script "l'en-tête de SKILL.md doit commencer par --- et contenir « name: $name »"
}
Write-Ok "en-tête de SKILL.md"

$python = Get-Command python, python3, py -ErrorAction SilentlyContinue | Select-Object -First 1
if ($python) {
  $checker = Join-Path $source 'scripts\check_guide.py'
  foreach ($guide in Get-ChildItem (Join-Path $PSScriptRoot 'e2e\fixtures') -Filter 'guide*.json') {
    $out = & $python.Source -I $checker $guide.FullName 2>&1
    if ($LASTEXITCODE -ne 0) {
      $out | Select-Object -Last 10 | ForEach-Object { Write-Host "      $_" }
      Stop-Script "check_guide.py refuse $($guide.Name), que l'app accepte : le script ne suit plus le format"
    }
  }
  Write-Ok "check_guide.py accepte les guides de test de l'app"
} else {
  Write-Warn "Python introuvable : check_guide.py n'est pas vérifié ici (la CI le fait)"
}

# --- 2. Le zip -------------------------------------------------------------

# ZipFile plutôt que Compress-Archive : chemins avec « / » dans le zip,
# quelle que soit la version de PowerShell, et le dossier guide-regles-mpg/
# en tête de chaque entrée.
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
New-Item -ItemType Directory -Force -Path (Split-Path $Destination) | Out-Null
if (Test-Path $Destination) { Remove-Item $Destination -Force }

$files = Get-ChildItem $source -Recurse -File |
  Where-Object { $_.FullName -notmatch '\\__pycache__\\' }
$zip = [IO.Compression.ZipFile]::Open($Destination, 'Create')
try {
  foreach ($f in $files) {
    $rel = $f.FullName.Substring($source.Length + 1).Replace('\', '/')
    [IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
      $zip, $f.FullName, "$name/$rel", 'Optimal') | Out-Null
  }
} finally {
  $zip.Dispose()
}
$size = [math]::Round((Get-Item $Destination).Length / 1KB)
Write-Ok "$Destination ($($files.Count) fichiers, $size Ko)"

# --- 3. Comparaison avec la copie installée --------------------------------

# L'app Claude garde les skills envoyés sous AppData\Local\Claude-Data.
$installed = Get-ChildItem (Join-Path $env:LOCALAPPDATA 'Claude-Data') -Recurse -Directory `
  -Filter $name -ErrorAction SilentlyContinue |
  Where-Object { Test-Path (Join-Path $_.FullName 'SKILL.md') } |
  Sort-Object LastWriteTime -Descending | Select-Object -First 1

if (-not $installed) {
  Write-Warn "pas de copie installée trouvée sur ce PC : envoie le zip dans Claude"
  exit 0
}

# Même contenu, fins de ligne mises à part (Git les convertit sous Windows).
function Get-Normalized($path) { (Get-Content $path -Raw -Encoding UTF8) -replace "`r`n", "`n" }
$different = @()
foreach ($f in $files) {
  $rel = $f.FullName.Substring($source.Length + 1)
  $other = Join-Path $installed.FullName $rel
  if (-not (Test-Path $other) -or (Get-Normalized $f.FullName) -ne (Get-Normalized $other)) {
    $different += $rel
  }
}

if ($different.Count -eq 0) {
  Write-Ok "la copie installée est déjà identique : rien à renvoyer"
} else {
  Write-Warn "la copie installée diffère ($($different -join ', ')) :"
  Write-Host "      envoie le zip dans Claude (Personnaliser → Skills), en remplaçant $name."
}
