<#
.SYNOPSIS
  Déploie Mon Petit Grenier sur le NAS, en une commande, depuis ce PC.

.DESCRIPTION
  Même méthode que BiblioPresto : archive -> transfert (scp -O) ->
  extraction (sudo tar) -> vérification du marqueur de version -> build
  distant -> contrôle de santé. Le NAS n'a ni git ni accès au dépôt
  GitHub (privé) : c'est ce PC qui lui envoie le code.

  Ce qui s'ajoute ici :
    - avec -Pr N : vérifie que la CI de la PR est verte, puis la fusionne ;
    - n'envoie que la version de main validée par la CI (on attend son
      verdict s'il tarde) : l'archive est fabriquée par git à partir de
      ce commit précis, jamais depuis le dossier de travail ;
    - liste ce qui change depuis la version en service, migrations de
      base comprises, et demande confirmation ;
    - sauvegarde la base avant de toucher à quoi que ce soit ;
    - supprime sur le NAS les fichiers retirés du dépôt (sinon une page
      supprimée serait encore construite) ;
    - attend que le conteneur se déclare en bonne santé (/api/health,
      migrations comprises), sinon affiche ses journaux.

  Le marqueur : l'archive contient un fichier .deploy-pending qui porte le
  commit attendu. Le NAS le vérifie avant de reconstruire (le piège du
  « tout CACHED » qu'évite déjà BiblioPresto), puis le renomme en
  .deployed-commit une fois l'app en bonne santé. Ce fichier dit, au
  déploiement suivant, quelle version est en service.

  Aucun secret stocké : ssh / scp / sudo demandent ce qu'il faut de façon
  interactive (rien si une clé SSH est installée, sauf le mot de passe
  sudo, demandé une fois au début de l'étape « Sauvegarde » : la ligne
  « [sudo] password for ... » attend ta frappe, qui ne s'affiche pas).

.EXAMPLE
  .\deploy.cmd -Pr 2
  Fusionne la PR n° 2 si sa CI est verte, puis déploie main.

.EXAMPLE
  .\deploy.cmd
  Déploie la dernière version de main.

.EXAMPLE
  .\deploy.cmd -DryRun
  Montre ce qui serait déployé, sans rien fusionner, envoyer ni redémarrer.
#>
[CmdletBinding()]
param(
  [string]$NasHost   = 'Thibault@192.168.1.92',
  [int]   $Port      = 22,
  [string]$RemoteDir = '/volume1/docker/monpetitgrenier',
  # « sudo docker » comme pour BiblioPresto ; « docker » suffit si
  # l'utilisateur SSH est dans le groupe docker.
  [string]$Docker    = 'sudo docker',
  # Adresse publique, pour vérifier depuis ce PC après coup (facultatif).
  [string]$AppUrl    = '',
  [int]   $Pr        = 0,
  [switch]$DryRun,
  [switch]$SkipBackup,
  [switch]$Yes
)

# « Continue » et non « Stop » : sous Windows PowerShell 5.1, « Stop »
# transforme le moindre message d'un programme externe sur sa sortie
# d'erreur (la progression de git, un avertissement de ssh) en arrêt du
# script. Chaque appel à git, gh, scp et ssh vérifie $LASTEXITCODE.
$ErrorActionPreference = 'Continue'
Set-Location -LiteralPath $PSScriptRoot
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

$Container   = 'monpetitgrenier'
$ArchiveName = 'monpetitgrenier.tar.gz'

function Step($msg) { Write-Host "`n=== $msg ===" -ForegroundColor Cyan }
function Info($msg) { Write-Host "  $msg" }
function Ok($msg)   { Write-Host "  OK  $msg" -ForegroundColor Green }
function Warn($msg) { Write-Host "  !   $msg" -ForegroundColor Yellow }
function Die($msg)  {
  Write-Host "`nECHEC : $msg" -ForegroundColor Red
  Write-Host "Rien n'a été redémarré avec du nouveau code." -ForegroundColor Red
  exit 1
}

function Confirm-Step($question) {
  if ($Yes) { return }
  $answer = Read-Host "  $question (o/N)"
  if ($answer -notmatch '^(o|oui|y|yes)$') { Write-Host "  Annulé." -ForegroundColor Yellow; exit 0 }
}

# Texte entre apostrophes pour bash : ' devient '\''.
function Quote-Sh([string]$s) { return "'" + ($s -replace "'", "'\''") + "'" }

# Script bash encodé pour le NAS. Transport en base64 (comme
# BiblioPresto) : aucun guillemet ne se fait massacrer entre PowerShell,
# ssh.exe et bash.
function ConvertTo-NasPayload([string]$script) {
  return [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($script -replace "`r", "")))
}

# Exécute un script bash sur le NAS et RÉCUPÈRE sa sortie. Réservé aux
# lectures : rien d'interactif ici (voir l'étape 6 pour sudo).
function Invoke-Nas([string]$script) {
  $b64 = ConvertTo-NasPayload $script
  $out = ssh -p $Port -o ConnectTimeout=10 $NasHost "echo $b64 | base64 -d | bash" 2>&1
  return @{ Code = $LASTEXITCODE; Output = ($out -join "`n") }
}

# Verdict des vérifications d'une PR : success, pending ou failure.
function Get-PrChecksState([int]$number) {
  $checks = (gh pr view $number --json statusCheckRollup | ConvertFrom-Json).statusCheckRollup
  if (-not $checks -or $checks.Count -eq 0) { return 'pending' }
  foreach ($c in $checks) {
    if ($c.status -and $c.status -ne 'COMPLETED') { return 'pending' }
    $state = if ($c.conclusion) { $c.conclusion } else { $c.state }
    if ($state -in @('FAILURE', 'CANCELLED', 'TIMED_OUT', 'ERROR', 'ACTION_REQUIRED')) { return 'failure' }
  }
  return 'success'
}

# Attend puis vérifie la CI déclenchée par le commit $sha de main.
function Wait-MainCi([string]$sha) {
  $short = $sha.Substring(0, 7)
  for ($i = 0; $i -lt 24; $i++) {
    $run = gh run list --branch main --limit 10 --json databaseId,headSha,status,conclusion |
      ConvertFrom-Json | Where-Object { $_.headSha -eq $sha } | Select-Object -First 1
    if ($run) {
      if ($run.status -ne 'completed') {
        Info "La CI de $short tourne, j'attends son verdict (2 à 4 minutes)..."
        gh run watch $run.databaseId --exit-status --interval 15 | Out-Null
        $run = gh run view $run.databaseId --json conclusion | ConvertFrom-Json
      }
      if ($run.conclusion -eq 'success') { Ok "CI verte sur $short"; return }
      Die "la CI de $short a échoué ($($run.conclusion)). Détail : gh run view $($run.databaseId)"
    }
    Start-Sleep -Seconds 5   # la CI démarre quelques secondes après la fusion
  }
  Die "aucune CI trouvée pour $short au bout de 2 minutes."
}

# ═══════════════════════════════════════════════════════════════════════

Write-Host "Mon Petit Grenier · déploiement vers $NasHost" -ForegroundColor White
if ($DryRun) { Warn "Mode essai : rien ne sera fusionné, envoyé ni redémarré." }
foreach ($tool in 'git', 'gh', 'ssh', 'scp', 'tar') {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) { Die "$tool introuvable." }
}

# --- 1) Fusion de la PR ----------------------------------------------------
if ($Pr -gt 0) {
  Step "PR n° $Pr"
  # $prInfo et pas $pr : PowerShell ignore la casse, $pr serait le
  # paramètre -Pr (un entier).
  $prInfo = gh pr view $Pr --json title,state,mergeable,baseRefName | ConvertFrom-Json
  if (-not $prInfo) { Die "PR n° $Pr introuvable." }
  Info "« $($prInfo.title) »"
  if ($prInfo.state -eq 'MERGED') {
    Ok "déjà fusionnée"
  } else {
    if ($prInfo.state -ne 'OPEN') { Die "la PR n° $Pr est fermée sans avoir été fusionnée." }
    if ($prInfo.baseRefName -ne 'main') { Die "la PR n° $Pr ne vise pas main ($($prInfo.baseRefName))." }
    if ($prInfo.mergeable -eq 'CONFLICTING') { Die "la PR n° $Pr a des conflits avec main." }
    $state = Get-PrChecksState $Pr
    if ($state -eq 'pending') {
      Info "Sa CI tourne encore, j'attends..."
      gh pr checks $Pr --watch --interval 15 | Out-Null
      $state = Get-PrChecksState $Pr
    }
    if ($state -ne 'success') { Die "la CI de la PR n° $Pr n'est pas verte. Détail : gh pr checks $Pr" }
    Ok "CI de la PR verte"
    if ($DryRun) {
      Warn "essai : la PR n'est pas fusionnée, la suite montre l'état actuel de main"
    } else {
      Confirm-Step "Fusionner la PR n° $Pr dans main ?"
      gh pr merge $Pr --merge
      if ($LASTEXITCODE) { Die "la fusion a échoué." }
      Ok "PR fusionnée"
    }
  }
}

# --- 2) Version à déployer : main, validée par la CI -----------------------
Step "Version à déployer"
git fetch --quiet origin main
if ($LASTEXITCODE) { Die "impossible de joindre GitHub (git fetch)." }
$target = (git rev-parse origin/main).Trim()
$short  = $target.Substring(0, 7)
Info "main = $(git log -1 --format='%h %s' $target)"
Wait-MainCi $target

# --- 3) Version en service sur le NAS, et ce qui change --------------------
Step "Version en service sur le NAS"
# .deployed-commit (posé par ce script) ; à défaut, la branche du .git
# présent dans le dossier (les déploiements faits avant ce script).
$probe = Invoke-Nas @"
cd $(Quote-Sh $RemoteDir) || exit 4
if [ -f .deployed-commit ]; then cat .deployed-commit; exit 0; fi
r=`$(sed -n 's/^ref: //p' .git/HEAD 2>/dev/null)
[ -n "`$r" ] && { cat ".git/`$r" 2>/dev/null || grep " `$r`$" .git/packed-refs | cut -d' ' -f1; }
"@
if ($probe.Code -eq 4) { Die "dossier $RemoteDir introuvable sur le NAS." }
if ($probe.Code) {
  if ($probe.Output -match 'banner|Bad Request|HTTP/') { Die "le port $Port du NAS répond en HTTP, pas en SSH (interface web ?). Le port SSH est en général 22." }
  Die "connexion au NAS impossible :`n  $($probe.Output)"
}
$deployed = ($probe.Output -split "`n" | Where-Object { $_ -match '^[0-9a-f]{40}$' } | Select-Object -Last 1)

if ($deployed -eq $target) { Ok "le NAS est déjà à jour ($short)."; exit 0 }

$deleted = @()
$known = $false
if ($deployed) {
  git cat-file -e "$deployed^{commit}" 2>$null
  $known = ($LASTEXITCODE -eq 0)
}
if ($known) {
  Info "en service : $(git log -1 --format='%h %s' $deployed)"
  $commits = @(git log --oneline "$deployed..$target")
  Info "$($commits.Count) commit(s) à déployer :"
  $commits | Select-Object -First 15 | ForEach-Object { Info "  $_" }
  if ($commits.Count -gt 15) { Info "  ... et $($commits.Count - 15) autres" }
  $migrations = @(git diff --name-only $deployed $target -- prisma/migrations | Where-Object { $_ -like '*migration.sql' })
  if ($migrations.Count) {
    Warn "$($migrations.Count) migration(s) de base, appliquée(s) au redémarrage :"
    $migrations | ForEach-Object { Info "  $_" }
  } else { Ok "aucune migration de base" }
  $deleted = @(git diff --name-only --diff-filter=D $deployed $target)
  if ($deleted.Count) { Info "$($deleted.Count) fichier(s) retiré(s) du dépôt, supprimé(s) sur le NAS." }
} else {
  Warn "version en service inconnue : liste des changements indisponible, et les fichiers retirés du dépôt ne seront pas supprimés cette fois."
}

if ($DryRun) { Write-Host "`nEssai terminé : rien n'a été modifié." -ForegroundColor Green; exit 0 }

Write-Host ""
Confirm-Step "Déployer $short sur le NAS ?"

# --- 4) Archive du commit exact, avec son marqueur ---------------------------
Step "Archive $ArchiveName"
# Fabriquée par git depuis le commit validé, pas depuis le dossier de
# travail : ni fichier en cours d'édition, ni .env local, ni node_modules.
$archive = Join-Path $env:TEMP $ArchiveName
git archive --format=tar.gz --add-virtual-file=".deploy-pending:$target" -o $archive $target
if ($LASTEXITCODE) { Die "git archive a échoué." }
$inArchive = (tar -xzOf $archive .deploy-pending | Out-String).Trim()
if ($inArchive -ne $target) { Die "l'archive porte le marqueur $inArchive, attendu $target." }
Ok "archive prête ($short, $([math]::Round((Get-Item $archive).Length / 1KB)) Ko)"

# --- 5) Transfert (scp -O : le SFTP d'UGOS ne voit pas tout le disque) -----
Step "Transfert vers ${NasHost}:$RemoteDir"
scp -O -P $Port $archive "${NasHost}:$RemoteDir/$ArchiveName"
if ($LASTEXITCODE) { Die "scp a échoué." }
Remove-Item -LiteralPath $archive
Ok "archive transférée"

# --- 6) Sur le NAS : sauvegarde, extraction, marqueur, build, santé --------
Step "Sauvegarde, extraction, vérification du marqueur, build et santé"
$backup = if ($SkipBackup) { "echo '  (sauvegarde sautée : -SkipBackup)'" } else {
  "echo '-> Sauvegarde de la base...'`n$Docker compose exec -T postgres-backup /backup.sh > /dev/null`necho '   OK  sauvegarde faite (dossier backups/)'"
}
$removals = ($deleted | ForEach-Object { "sudo rm -f -- $(Quote-Sh $_)" }) -join "`n"

$remote = @"
set -e
cd $(Quote-Sh $RemoteDir)
$backup
echo '-> Extraction...'
# sudo : les fichiers appartiennent à root (builds Docker précédents) ;
# --no-same-owner : ils restent à root.
sudo tar --no-same-owner -xzf $ArchiveName
sudo rm -f $ArchiveName
GOT=`$(cat .deploy-pending)
if [ "`$GOT" != "$target" ]; then
  echo "MARQUEUR KO : le NAS a `$GOT, attendu $target -- build annulé"; exit 3
fi
echo '   OK  marqueur vérifié ($short)'
$removals
echo "-> Reconstruction de l'image et redémarrage (quelques minutes)..."
$Docker compose up -d --build app
echo "-> Attente du feu vert de l'app (migrations comprises)..."
i=0
while [ `$i -lt 60 ]; do
  s=`$($Docker inspect --format '{{.State.Health.Status}}' $Container 2>/dev/null || echo inconnu)
  if [ "`$s" = healthy ]; then
    sudo mv -f .deploy-pending .deployed-commit
    echo '   OK  application en bonne santé'
    exit 0
  fi
  if [ "`$s" = unhealthy ]; then break; fi
  sleep 5
  i=`$((i+1))
done
echo "   ECHEC  l'app ne répond pas correctement (état : `$s). Derniers journaux :"
$Docker compose logs --tail 60 app
exit 1
"@
# ssh appelé ICI, au niveau principal, et pas dans une fonction : une
# fonction PowerShell capture tout ce qu'elle affiche pour en faire sa
# valeur de retour. La question « [sudo] password » restait alors
# invisible, et le déploiement attendait un mot de passe que personne ne
# savait devoir taper (premier essai réel, 15 octobre). -t : un vrai
# terminal, pour que sudo puisse poser sa question.
$payload = ConvertTo-NasPayload $remote
ssh -t -p $Port $NasHost "echo $payload | base64 -d | bash"
$code = $LASTEXITCODE
if ($code -eq 3) { Die "le marqueur ne correspond pas : build annulé, l'ancienne version tourne toujours." }
if ($code) {
  Write-Host "`nECHEC : le déploiement a échoué sur le NAS (détail juste au-dessus)." -ForegroundColor Red
  Write-Host "La base a été sauvegardée avant, dans backups/ sur le NAS." -ForegroundColor Red
  exit 1
}

# --- 7) Vérification depuis ce PC -----------------------------------------
if ($AppUrl) {
  Step "Vérification depuis ce PC"
  try {
    $r = Invoke-WebRequest -Uri "$($AppUrl.TrimEnd('/'))/api/health" -UseBasicParsing -TimeoutSec 15
    Ok "$AppUrl répond ($($r.StatusCode))"
  } catch { Warn "$AppUrl ne répond pas depuis ce PC : $($_.Exception.Message)" }
}

Write-Host "`nDéployé : $(git log -1 --format='%h %s' $target)" -ForegroundColor Green
Write-Host "-> Recharge l'app (sur iPhone : ferme-la complètement puis rouvre-la)." -ForegroundColor Green
