<#
.SYNOPSIS
  Sauvegarde la base de Mon Petit Grenier, vérifie qu'elle se restaure,
  et en garde une copie sur ce PC.

.DESCRIPTION
  1. Sur le NAS (ops/sauvegarde.sh) : dump de la base, rechargé dans une
     base Postgres temporaire, et comparé à la base en service (jeux,
     soirées, parties, participants). La base en service n'est que lue.
  2. Copie du dump sur ce PC, dans Documents\Sauvegardes\MonPetitGrenier :
     si le disque du NAS lâche, l'historique ne part pas avec lui. Les
     30 copies les plus récentes sont gardées.

  Lancé aussi par deploy.ps1 avant chaque déploiement. Pas de mot de
  passe : clé SSH, et l'utilisateur SSH est dans le groupe docker.

.EXAMPLE
  .\backup.cmd
#>
[CmdletBinding()]
param(
  [string]$NasHost   = 'Thibault@192.168.1.92',
  [int]   $Port      = 22,
  [string]$RemoteDir = '/volume1/docker/monpetitgrenier',
  [string]$LocalDir  = (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Sauvegardes\MonPetitGrenier'),
  [int]   $Keep      = 30
)

$ErrorActionPreference = 'Continue'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

Write-Host "`n=== Sauvegarde de la base ===" -ForegroundColor Cyan

# Le script bash part en base64 : aucun guillemet abîmé entre PowerShell,
# ssh.exe et bash (même transport que deploy.ps1).
$script = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'ops\sauvegarde.sh')
$remote = "cd '$RemoteDir' || exit 4`n" + ($script -replace "`r", "")
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($remote))

# Sortie affichée au fil de l'eau ET gardée pour y lire FICHIER=.
$lines = New-Object System.Collections.Generic.List[string]
ssh -p $Port -o ConnectTimeout=10 $NasHost "echo $b64 | base64 -d | bash" 2>&1 | ForEach-Object {
  $line = "$_"
  $lines.Add($line)
  if ($line -notmatch '^FICHIER=|post-quantum|store now|upgraded') { Write-Host "  $line" }
}
if ($LASTEXITCODE) {
  Write-Host "`nECHEC : la sauvegarde ou sa vérification a échoué (détail au-dessus)." -ForegroundColor Red
  exit 1
}

$file = ($lines | Where-Object { $_ -like 'FICHIER=*' } | Select-Object -Last 1) -replace '^FICHIER=', ''
if (-not $file) {
  Write-Host "`nECHEC : le NAS n'a pas indiqué quel fichier rapatrier." -ForegroundColor Red
  exit 1
}

Write-Host "-> Copie sur ce PC..."
New-Item -ItemType Directory -Force -Path $LocalDir | Out-Null
scp -O -q -P $Port "${NasHost}:$file" "$LocalDir\"
if ($LASTEXITCODE) {
  Write-Host "`nECHEC : copie sur le PC impossible (la sauvegarde reste sur le NAS)." -ForegroundColor Red
  exit 1
}
$name = Split-Path $file -Leaf
Write-Host "   OK  $LocalDir\$name" -ForegroundColor Green

# Rotation locale : les $Keep plus récentes suffisent.
Get-ChildItem -Path $LocalDir -Filter 'monpetitgrenier-*.sql.gz' |
  Sort-Object LastWriteTime -Descending |
  Select-Object -Skip $Keep |
  Remove-Item -Force
exit 0
