# Déploie Mon Petit Grenier sur le NAS, depuis ce PC.
#
# Utilisation (dans un terminal, à la racine du projet) :
#
#   .\deploy.cmd             déploie la version actuelle de main
#   .\deploy.cmd -Pr 2       fusionne la PR n° 2 (si sa CI est verte),
#                            attend la CI de main, puis déploie
#   .\deploy.cmd -DryRun     montre ce qui serait déployé, sans rien faire
#   .\deploy.cmd -SkipBackup sans sauvegarde de la base avant (déconseillé)
#   .\deploy.cmd -Yes        sans demander de confirmation
#
# Ce que fait le script, dans l'ordre :
#   1. (avec -Pr) vérifie que la CI de la PR est verte, puis la fusionne
#   2. vérifie que la CI de la dernière version de main est verte
#      (et l'attend si elle tourne encore)
#   3. lit la version en service sur le NAS, et liste ce qui va changer,
#      migrations de base comprises
#   4. demande confirmation
#   5. sur le NAS : sauvegarde la base, récupère main, reconstruit
#      l'image, redémarre l'app, et attend qu'elle se déclare en bonne
#      santé (/api/health) — sinon, affiche ses derniers journaux
#
# Rien n'est déployé si une étape échoue avant le point 5.
#
# ── Mise en place (une seule fois) ──────────────────────────────────────
#
#   1. Copier .env.deploy.example en .env.deploy, et le remplir.
#      .env.deploy n'est jamais commité (.gitignore).
#   2. Recommandé : une clé SSH, pour ne pas taper le mot de passe du NAS
#      à chaque déploiement :
#        ssh-keygen -t ed25519
#        type $env:USERPROFILE\.ssh\id_ed25519.pub | ssh UTILISATEUR@NAS "mkdir -p ~/.ssh && chmod 700 ~/.ssh && cat >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys"
#      (les chmod comptent : SSH ignore une clé dont le dossier est trop ouvert)
#   3. GitHub CLI connecté (gh auth status) : le script lit la CI avec.
#
# Compatible Windows PowerShell 5.1 (celui livré avec Windows) et
# PowerShell 7. Enregistré en UTF-8 avec BOM : sans lui, PowerShell 5.1
# lit mal les accents.

[CmdletBinding()]
param(
    [int]$Pr = 0,
    [switch]$DryRun,
    [switch]$SkipBackup,
    [switch]$Yes
)

# « Continue » et non « Stop » : sous Windows PowerShell 5.1, « Stop »
# transforme le moindre message d'un programme externe sur sa sortie
# d'erreur (la progression de git, un avertissement de ssh) en arrêt du
# script. Chaque appel à git, gh et ssh vérifie $LASTEXITCODE à la place.
$ErrorActionPreference = "Continue"
Set-Location -LiteralPath $PSScriptRoot
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }

$Container = "monpetitgrenier"

# ── Affichage ────────────────────────────────────────────────────────────

function Step([string]$text) { Write-Host ""; Write-Host "▶ $text" -ForegroundColor Cyan }
function Info([string]$text) { Write-Host "  $text" }
function Ok([string]$text) { Write-Host "  ✓ $text" -ForegroundColor Green }
function Warn([string]$text) { Write-Host "  ! $text" -ForegroundColor Yellow }
function Fail([string]$text) {
    Write-Host ""
    Write-Host "✗ $text" -ForegroundColor Red
    Write-Host "  Rien n'a été déployé." -ForegroundColor Red
    exit 1
}

function Confirm-Step([string]$question) {
    if ($Yes) { return }
    $answer = Read-Host "  $question (o/N)"
    if ($answer -notmatch '^(o|oui|y|yes)$') {
        Write-Host "  Annulé." -ForegroundColor Yellow
        exit 0
    }
}

# ── Configuration ────────────────────────────────────────────────────────

function Read-DeployConfig {
    $path = Join-Path $PSScriptRoot ".env.deploy"
    if (-not (Test-Path -LiteralPath $path)) {
        Fail "Fichier .env.deploy introuvable. Copie .env.deploy.example en .env.deploy et remplis-le."
    }
    $config = @{}
    foreach ($line in Get-Content -LiteralPath $path -Encoding UTF8) {
        $trimmed = $line.Trim()
        if ($trimmed -eq "" -or $trimmed.StartsWith("#")) { continue }
        $eq = $trimmed.IndexOf("=")
        if ($eq -lt 1) { continue }
        $key = $trimmed.Substring(0, $eq).Trim()
        $value = $trimmed.Substring($eq + 1).Trim().Trim('"').Trim("'")
        $config[$key] = $value
    }
    foreach ($required in @("NAS_HOST", "NAS_USER", "NAS_PATH")) {
        if (-not $config[$required]) { Fail "$required manque dans .env.deploy." }
    }
    if (-not $config["NAS_PORT"]) { $config["NAS_PORT"] = "22" }
    if (-not $config["NAS_DOCKER"]) { $config["NAS_DOCKER"] = "docker" }
    return $config
}

function Assert-Tool([string]$name, [string]$hint) {
    if (-not (Get-Command $name -ErrorAction SilentlyContinue)) { Fail "$name introuvable. $hint" }
}

# ── GitHub ───────────────────────────────────────────────────────────────

# Verdict des vérifications d'une PR : "success", "pending" ou "failure".
function Get-PrChecksState([int]$number) {
    $json = gh pr view $number --json statusCheckRollup 2>$null
    if ($LASTEXITCODE -ne 0) { Fail "PR n° $number introuvable sur GitHub." }
    $checks = ($json | ConvertFrom-Json).statusCheckRollup
    if (-not $checks -or $checks.Count -eq 0) { return "pending" }
    foreach ($c in $checks) {
        $state = if ($c.conclusion) { $c.conclusion } else { $c.state }
        if ($c.status -and $c.status -ne "COMPLETED") { return "pending" }
        if ($state -in @("FAILURE", "CANCELLED", "TIMED_OUT", "ERROR", "ACTION_REQUIRED")) { return "failure" }
    }
    return "success"
}

# Attend puis vérifie la CI déclenchée par la version $sha de main.
function Wait-MainCi([string]$sha) {
    $short = $sha.Substring(0, 7)
    for ($i = 0; $i -lt 24; $i++) {
        $runs = gh run list --branch main --limit 10 --json databaseId,headSha,status,conclusion | ConvertFrom-Json
        $run = $runs | Where-Object { $_.headSha -eq $sha } | Select-Object -First 1
        if ($run) {
            if ($run.status -ne "completed") {
                Info "La CI de $short tourne, j'attends son verdict (2 à 4 minutes)…"
                gh run watch $run.databaseId --exit-status --interval 15 | Out-Null
                $run = gh run view $run.databaseId --json conclusion | ConvertFrom-Json
            }
            if ($run.conclusion -eq "success") { Ok "CI verte sur $short"; return }
            Fail "La CI de $short a échoué ($($run.conclusion)). Corrige-la avant de déployer : gh run view $($run.databaseId)"
        }
        # La CI démarre quelques secondes après la fusion.
        Start-Sleep -Seconds 5
    }
    Fail "Aucune CI trouvée pour $short au bout de 2 minutes."
}

# ── NAS ──────────────────────────────────────────────────────────────────

function Get-SshTarget($config) { return "$($config['NAS_USER'])@$($config['NAS_HOST'])" }

# Commande courte, sortie récupérée (pas de terminal interactif).
function Invoke-Nas($config, [string]$command) {
    $output = ssh -p $config["NAS_PORT"] -o ConnectTimeout=10 (Get-SshTarget $config) $command 2>&1
    return @{ Code = $LASTEXITCODE; Output = ($output -join "`n") }
}

# Script complet exécuté sur le NAS, avec un vrai terminal (-t) : un
# éventuel « sudo » peut demander son mot de passe. Le script voyage
# encodé en base64 pour échapper aux guillemets de PowerShell et de sh.
function Invoke-NasScript($config, [string]$script) {
    $unix = $script -replace "`r", ""
    $b64 = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($unix))
    ssh -t -p $config["NAS_PORT"] -o ConnectTimeout=10 (Get-SshTarget $config) "echo $b64 | base64 -d | sh"
    return $LASTEXITCODE
}

# ═════════════════════════════════════════════════════════════════════════

Write-Host "Mon Petit Grenier · déploiement" -ForegroundColor White
if ($DryRun) { Warn "Mode essai : rien ne sera fusionné ni déployé." }

$config = Read-DeployConfig
Assert-Tool "git" "Installe Git for Windows."
Assert-Tool "gh" "Installe GitHub CLI (winget install GitHub.cli) puis : gh auth login"
Assert-Tool "ssh" "Active le client OpenSSH de Windows (Paramètres › Fonctionnalités facultatives)."

# ── 1. Fusion de la PR ───────────────────────────────────────────────────

if ($Pr -gt 0) {
    Step "PR n° $Pr"
    # $prInfo et pas $pr : PowerShell ignore la casse, $pr serait le
    # paramètre -Pr (un entier).
    $prInfo = gh pr view $Pr --json title,state,mergeable,baseRefName | ConvertFrom-Json
    if ($LASTEXITCODE -ne 0) { Fail "PR n° $Pr introuvable." }
    Info "« $($prInfo.title) »"
    if ($prInfo.state -eq "MERGED") {
        Ok "Déjà fusionnée."
    } else {
        if ($prInfo.state -ne "OPEN") { Fail "La PR n° $Pr est fermée sans avoir été fusionnée." }
        if ($prInfo.baseRefName -ne "main") { Fail "La PR n° $Pr ne vise pas main ($($prInfo.baseRefName))." }
        if ($prInfo.mergeable -eq "CONFLICTING") { Fail "La PR n° $Pr a des conflits avec main." }

        $state = Get-PrChecksState $Pr
        if ($state -eq "pending") {
            Info "Sa CI tourne encore, j'attends…"
            gh pr checks $Pr --watch --interval 15 | Out-Null
            $state = Get-PrChecksState $Pr
        }
        if ($state -ne "success") { Fail "La CI de la PR n° $Pr n'est pas verte. Détail : gh pr checks $Pr" }
        Ok "CI de la PR verte"

        if ($DryRun) {
            Warn "Essai : la PR n'est pas fusionnée, la suite montre l'état actuel de main."
        } else {
            Confirm-Step "Fusionner la PR n° $Pr dans main ?"
            gh pr merge $Pr --merge
            if ($LASTEXITCODE -ne 0) { Fail "La fusion a échoué." }
            Ok "PR fusionnée"
        }
    }
}

# ── 2. CI de main ────────────────────────────────────────────────────────

Step "Version à déployer"
git fetch --quiet origin main
if ($LASTEXITCODE -ne 0) { Fail "Impossible de joindre GitHub (git fetch)." }
$target = (git rev-parse origin/main).Trim()
Info "main = $(git log -1 --format='%h %s' origin/main)"
Wait-MainCi $target

# ── 3. Ce qui va changer ─────────────────────────────────────────────────

Step "Version en service sur le NAS"
$deployed = Invoke-Nas $config "cd '$($config['NAS_PATH'])' && git rev-parse HEAD"
if ($deployed.Code -ne 0) {
    if ($deployed.Output -match "banner|Bad Request|HTTP/") {
        Fail "Le port $($config['NAS_PORT']) du NAS répond en HTTP, pas en SSH : c'est sans doute l'interface web. Le port SSH est en général 22 (NAS_PORT dans .env.deploy)."
    }
    if ($deployed.Output -match "Permission denied") {
        Fail "Le NAS refuse la connexion SSH (utilisateur ou mot de passe, ou clé non installée) :`n  $($deployed.Output)"
    }
    Fail "Connexion au NAS ou dépôt introuvable ($($config['NAS_PATH'])) :`n  $($deployed.Output)"
}
$deployedSha = ($deployed.Output -split "`n" | Where-Object { $_ -match '^[0-9a-f]{40}$' } | Select-Object -Last 1)
if (-not $deployedSha) { Fail "Version du NAS illisible :`n  $($deployed.Output)" }

if ($deployedSha -eq $target) {
    Ok "Le NAS est déjà à jour ($($target.Substring(0, 7)))."
    exit 0
}

git cat-file -e "$deployedSha^{commit}" 2>$null
if ($LASTEXITCODE -eq 0) {
    Info "En service : $(git log -1 --format='%h %s' $deployedSha)"
    $commits = @(git log --oneline "$deployedSha..$target")
    Info "$($commits.Count) commit(s) à déployer :"
    $commits | Select-Object -First 15 | ForEach-Object { Info "  $_" }
    if ($commits.Count -gt 15) { Info "  … et $($commits.Count - 15) autres" }
    $migrations = @(git diff --name-only "$deployedSha" "$target" -- prisma/migrations | Where-Object { $_ -like "*migration.sql" })
    if ($migrations.Count -gt 0) {
        Warn "$($migrations.Count) migration(s) de base, appliquée(s) au redémarrage :"
        $migrations | ForEach-Object { Info "  $_" }
    } else {
        Ok "Aucune migration de base."
    }
} else {
    Warn "La version du NAS ($($deployedSha.Substring(0, 7))) est inconnue ici : liste des changements indisponible."
}

if ($DryRun) {
    Write-Host ""
    Ok "Essai terminé : rien n'a été modifié."
    exit 0
}

# ── 4. Confirmation ──────────────────────────────────────────────────────

Write-Host ""
Confirm-Step "Déployer $($target.Substring(0, 7)) sur le NAS ?"

# ── 5. Déploiement ───────────────────────────────────────────────────────

Step "Déploiement sur le NAS"
$docker = $config["NAS_DOCKER"]
$backup = if ($SkipBackup) { "echo '  (sauvegarde ignorée : -SkipBackup)'" } else {
    "echo '→ Sauvegarde de la base…' && $docker compose exec -T postgres-backup /backup.sh > /dev/null && echo '  ✓ sauvegarde faite (dossier backups/)'"
}

$remote = @"
set -e
cd '$($config['NAS_PATH'])'
$backup
echo '→ Récupération de main…'
git fetch --quiet origin
git checkout --quiet main
git pull --ff-only --quiet origin main
echo "  ✓ version : `$(git log -1 --format='%h %s')"
echo "→ Reconstruction de l'image et redémarrage (quelques minutes)…"
$docker compose up -d --build app
echo "→ Attente du feu vert de l'application (migrations comprises)…"
i=0
while [ `$i -lt 60 ]; do
  s=`$($docker inspect --format '{{.State.Health.Status}}' $Container 2>/dev/null || echo inconnu)
  if [ "`$s" = healthy ]; then echo '  ✓ application en bonne santé'; exit 0; fi
  if [ "`$s" = unhealthy ]; then break; fi
  sleep 5
  i=`$((i+1))
done
echo "  ✗ l'application ne répond pas correctement (état : `$s). Derniers journaux :"
$docker compose logs --tail 60 app
exit 1
"@

$code = Invoke-NasScript $config $remote
if ($code -ne 0) {
    Write-Host ""
    Write-Host "✗ Le déploiement a échoué sur le NAS : le détail est juste au-dessus." -ForegroundColor Red
    Write-Host "  Les sauvegardes de la base sont dans backups/ sur le NAS." -ForegroundColor Red
    exit 1
}

if ($config["APP_URL"]) {
    Step "Vérification depuis ce PC"
    try {
        $health = Invoke-WebRequest -Uri "$($config['APP_URL'].TrimEnd('/'))/api/health" -UseBasicParsing -TimeoutSec 15
        Ok "$($config['APP_URL']) répond ($($health.StatusCode))"
    } catch {
        Warn "$($config['APP_URL']) ne répond pas depuis ce PC : $($_.Exception.Message)"
        Warn "L'app tourne sur le NAS ; vérifie Caddy ou la box si c'est inattendu."
    }
}

Write-Host ""
Write-Host "✓ Déployé : $(git log -1 --format='%h %s' $target)" -ForegroundColor Green
