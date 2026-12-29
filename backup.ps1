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
  3. Copie des livrets PDF et visuels WebP de guide (hors de la base) dans le sous-dossier livrets :
     seulement ceux qui manquent, aucun n'est jamais supprimé. Tous sont vérifiés.

  Planifié chaque semaine par backup-planifier.ps1 (tâche Windows).

  Lancé aussi par deploy.ps1 avant chaque déploiement. Pas de mot de
  passe : clé SSH, et l'utilisateur SSH est dans le groupe docker.

.EXAMPLE
  .\backup.cmd

.NOTES
  Cible : paramètres explicites, sinon variables d'environnement
  MPG_BACKUP_NAS_HOST et MPG_BACKUP_REMOTE_DIR (processus puis utilisateur).
  L'option -ValidateOnly contrôle la configuration sans accès réseau.
#>
[CmdletBinding()]
param(
  [string]$NasHost   = '',
  [int]   $Port      = 22,
  [string]$RemoteDir = '',
  [string]$LocalDir  = (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Sauvegardes\MonPetitGrenier'),
  [int]   $Keep      = 30,
  [switch]$ValidateOnly
)

# Résolution locale : une valeur explicite, même vide, prévaut et est validée.
# Les tâches planifiées peuvent démarrer avant que leur environnement ne soit
# renouvelé ; la lecture de la configuration User évite d'y inscrire la cible.
function Read-BackupSetting([string]$Name) {
  $value = [Environment]::GetEnvironmentVariable($Name, 'Process')
  if ([string]::IsNullOrWhiteSpace($value)) {
    try { $value = [Environment]::GetEnvironmentVariable($Name, 'User') }
    catch { $value = $null }
  }
  return $value
}
if (-not $PSBoundParameters.ContainsKey('NasHost')) {
  $NasHost = Read-BackupSetting 'MPG_BACKUP_NAS_HOST'
}
if (-not $PSBoundParameters.ContainsKey('RemoteDir')) {
  $RemoteDir = Read-BackupSetting 'MPG_BACKUP_REMOTE_DIR'
}
# Aucun accès SSH, aucun fichier écrit si les paramètres sont absents ou
# contiennent des caractères pouvant être interprétés par le shell distant.
# Ce script utilise le protocole scp classique (-O) : chemin POSIX sans espace.
if ([string]::IsNullOrWhiteSpace($NasHost) -or $NasHost -notmatch '^(?:[A-Za-z0-9_][A-Za-z0-9._-]*@)?[A-Za-z0-9][A-Za-z0-9.-]*$') {
  Write-Error 'Cible NAS absente ou invalide : renseigner MPG_BACKUP_NAS_HOST (ou -NasHost, format utilisateur@hote ou hote).'
  exit 2
}
if ([string]::IsNullOrWhiteSpace($RemoteDir) -or $RemoteDir -notmatch '^/[A-Za-z0-9._/-]+$' -or $RemoteDir -match '(^|/)\.\.?(/|$)' -or $RemoteDir -match '^/+$') {
  Write-Error 'Dossier distant absent ou invalide : renseigner MPG_BACKUP_REMOTE_DIR (ou -RemoteDir, chemin POSIX absolu sans espace ni ..).'
  exit 2
}
if ($Port -lt 1 -or $Port -gt 65535 -or $Keep -lt 1 -or [string]::IsNullOrWhiteSpace($LocalDir)) {
  Write-Error 'Paramètres sauvegarde invalides : vérifier -Port, -Keep et -LocalDir.'
  exit 2
}
if ($ValidateOnly) {
  Write-Host 'Configuration de sauvegarde valide (aucun accès réseau).' -ForegroundColor Green
  exit 0
}

$ErrorActionPreference = 'Continue'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

Write-Host "`n=== Sauvegarde de la base ===" -ForegroundColor Cyan

# Le script bash part en base64 : aucun guillemet abîmé entre PowerShell,
# ssh.exe et bash (même transport que deploy.ps1).
. (Join-Path $PSScriptRoot 'ops\backup-assets.ps1')
$assetSource = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'ops\backup-assets-manifest.cjs')
$sourceB64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($assetSource -replace "`r", "")))
$script = Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot 'ops\sauvegarde.sh')
$remote = "cd '$RemoteDir' || exit 4`nASSET_SOURCE_B64='$sourceB64'`n" + ($script -replace "`r", "")
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($remote))

# Sortie affichée au fil de l'eau ET gardée pour y lire FICHIER=.
$lines = New-Object System.Collections.Generic.List[string]
ssh -p $Port -o ConnectTimeout=10 $NasHost "echo $b64 | base64 -d | bash" 2>&1 | ForEach-Object {
  $line = "$_"
  $lines.Add($line)
  if ($line -notmatch '^FICHIER=|^ASSET=|^ASSET-COUNT=|^ASSET-END=|^DUMP=|post-quantum|store now|upgraded') { Write-Host "  $line" }
}
if ($LASTEXITCODE) {
  Write-Host "`nECHEC : la sauvegarde ou sa vérification a échoué (détail au-dessus)." -ForegroundColor Red
  exit 1
}

try {
  $manifest = Read-VerifiedBackupManifest $lines
  $file = $manifest.DumpPath
  $name = Split-Path $file -Leaf

  Write-Host "-> Copie vérifiée du dump sur ce PC..."
  New-Item -ItemType Directory -Force -Path $LocalDir -ErrorAction Stop | Out-Null
  Copy-VerifiedBackupFile $file $LocalDir $name $manifest.Dump
  Write-Host "   OK  $LocalDir\$name" -ForegroundColor Green

  # Pas de lecture SCP directe des originaux 0600. L'app exporte les seuls
  # fichiers manquants dans un dossier privé temporaire de l'utilisateur SSH.
  # Les fichiers existants sont comparés, jamais écrasés ni supprimés.
  Write-Host "-> Copie vérifiée des livrets et visuels privés..."
  $booksDir = Join-Path $LocalDir 'livrets'
  New-Item -ItemType Directory -Force -Path $booksDir -ErrorAction Stop | Out-Null
  $copied = Copy-PrivateBackupAssets $manifest.Assets $booksDir $sourceB64
  Write-BackupManifestReceipt $LocalDir $name $manifest
  Write-Host "   OK  $copied nouveau(x), $($manifest.Assets.Count) vérifiés : $booksDir" -ForegroundColor Green
} catch {
  Write-Host "`nECHEC : sauvegarde incomplète ($($_.Exception.Message)). Le dump déjà copié est conservé ; aucune rotation." -ForegroundColor Red
  exit 1
}

# Rotation locale seulement après la réussite du dump ET de ses fichiers.
# Les preuves de transfert suivent la même rotation que leurs dumps ; les
# PDF/WebP ne sont jamais concernés.
Get-ChildItem -LiteralPath $LocalDir -Filter 'monpetitgrenier-*.sql.gz' -File |
  Sort-Object LastWriteTime -Descending |
  Select-Object -Skip $Keep |
  ForEach-Object {
    Remove-Item -LiteralPath $_.FullName -Force
    $receipt = $_.FullName + '.assets.manifest'
    if (Test-Path -LiteralPath $receipt -PathType Leaf) { Remove-Item -LiteralPath $receipt -Force }
  }
exit 0
