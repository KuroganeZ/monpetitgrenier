#!/usr/bin/env bash
# Déploie Mon Petit Grenier sur le NAS, en une commande, depuis ce Mac.
# Version Mac de deploy.ps1 : mêmes étapes, mêmes vérifications.
#
# Archive -> transfert (scp -O) dans /tmp -> extraction -> vérification du
# marqueur de version -> copie dans le dossier de l'app, vérifiée fichier
# par fichier -> build distant -> contrôle de santé. Le NAS n'a ni git ni
# accès au dépôt GitHub (privé) : c'est ce Mac qui lui envoie le code.
#
# Ce qui s'ajoute :
#   - avec --pr N : vérifie que la CI de la PR est verte, puis la fusionne ;
#   - n'envoie que la version de main validée par la CI (on attend son
#     verdict s'il tarde) : l'archive est fabriquée par git à partir de ce
#     commit précis, jamais depuis le dossier de travail ;
#   - liste ce qui change depuis la version en service, migrations de base
#     comprises, et demande confirmation ;
#   - sauvegarde la base avant de toucher à quoi que ce soit, vérifie que
#     la sauvegarde se restaure et en garde une copie sur ce Mac
#     (backup.sh) ;
#   - supprime sur le NAS les fichiers retirés du dépôt (sinon une page
#     supprimée serait encore construite) ;
#   - attend que le conteneur se déclare en bonne santé (/api/health,
#     migrations comprises), sinon affiche ses journaux.
#
# Le marqueur : l'archive contient un fichier .deploy-pending qui porte le
# commit attendu. Le NAS le vérifie avant de reconstruire, puis le renomme
# en .deployed-commit une fois l'app en bonne santé. Ce fichier dit, au
# déploiement suivant, quelle version est en service — qu'il ait été fait
# depuis ce Mac ou depuis le PC.
#
# Aucun secret stocké : la clé SSH est installée sur le NAS (phrase
# secrète gardée dans le trousseau macOS), et l'utilisateur SSH est dans
# le groupe docker.
#
# Utilisation :
#   ./deploy.sh --dry-run    ce qui serait déployé, sans rien toucher
#   ./deploy.sh              déploie la dernière version de main
#   ./deploy.sh --pr 2       fusionne la PR n° 2 si sa CI est verte, puis déploie
#   Autres options : --skip-backup, --yes (pas de questions)
#
# Réglages (variables d'environnement, valeurs par défaut ci-dessous) :
#   NAS_HOST, NAS_PORT, REMOTE_DIR, DOCKER, APP_URL

# Compatible avec le bash 3.2 livré avec macOS. Pas de « set -e » : chaque
# appel à git, gh, scp et ssh est vérifié, avec un message clair.
set -uo pipefail

NAS_HOST=${NAS_HOST:-Thibault@192.168.1.92}
NAS_PORT=${NAS_PORT:-22}
REMOTE_DIR=${REMOTE_DIR:-/volume1/docker/monpetitgrenier}
# L'utilisateur SSH est dans le groupe docker : pas besoin de sudo.
DOCKER=${DOCKER:-docker}
# Adresse publique, pour vérifier depuis ce Mac après coup (facultatif).
APP_URL=${APP_URL:-}

CONTAINER=monpetitgrenier
ARCHIVE_NAME=monpetitgrenier.tar.gz

PR=0
DRY_RUN=0
SKIP_BACKUP=0
YES=0
while [ $# -gt 0 ]; do
  case "$1" in
    --pr) PR=${2:-0}; shift ;;
    --dry-run) DRY_RUN=1 ;;
    --skip-backup) SKIP_BACKUP=1 ;;
    --yes) YES=1 ;;
    -h | --help) sed -n '2,/^$/s/^# \{0,1\}//p' "$0"; exit 0 ;;
    *) echo "Option inconnue : $1 (voir ./deploy.sh --help)"; exit 2 ;;
  esac
  shift
done

cd "$(dirname "$0")" || exit 1
# gh et le git récent viennent de Homebrew.
export PATH="/opt/homebrew/bin:$PATH"

step() { printf '\n\033[36m=== %s ===\033[0m\n' "$1"; }
info() { printf '  %s\n' "$1"; }
ok() { printf '\033[32m  OK  %s\033[0m\n' "$1"; }
warn() { printf '\033[33m  !   %s\033[0m\n' "$1"; }
die() {
  printf '\n\033[31mECHEC : %s\033[0m\n' "$1"
  printf "\033[31mRien n'a été redémarré avec du nouveau code.\033[0m\n"
  exit 1
}

confirm() {
  [ "$YES" -eq 1 ] && return 0
  local answer
  read -r -p "  $1 (o/N) " answer
  case "$answer" in
    o | O | oui | Oui | y | yes) return 0 ;;
    *) printf '\033[33m  Annulé.\033[0m\n'; exit 0 ;;
  esac
}

# Texte entre apostrophes pour bash : ' devient '\''.
quote_sh() { printf "'%s'" "$(printf '%s' "$1" | sed "s/'/'\\\\''/g")"; }

# Script bash pour le NAS, transporté en base64 (comme depuis le PC) :
# aucun guillemet ne se fait abîmer en route.
nas_payload() { base64 | tr -d '\n'; }

# Exécute sur le NAS le script lu sur l'entrée standard, et affiche sa
# sortie. Réservé aux courtes lectures.
nas() {
  local b64
  b64=$(nas_payload)
  ssh -p "$NAS_PORT" -o ConnectTimeout=10 "$NAS_HOST" "echo $b64 | base64 -d | bash" 2>&1
}

# Verdict des vérifications d'une PR : success, pending ou failure.
pr_checks_state() {
  gh pr view "$1" --json statusCheckRollup --jq '
    .statusCheckRollup as $c
    | ["FAILURE", "CANCELLED", "TIMED_OUT", "ERROR", "ACTION_REQUIRED"] as $bad
    | if ($c | length) == 0 then "pending"
      elif any($c[]; (.status // "") as $s | $s != "" and $s != "COMPLETED") then "pending"
      elif any($c[]; (if (.conclusion // "") != "" then .conclusion else (.state // "") end) as $s
                     | any($bad[]; . == $s)) then "failure"
      else "success" end'
}

# Attend puis vérifie la CI déclenchée par le commit $1 de main.
wait_main_ci() {
  local sha=$1 short=${1:0:7} run id status conclusion i
  for i in $(seq 1 24); do
    run=$(gh run list --branch main --limit 10 --json databaseId,headSha,status,conclusion \
      --jq ".[] | select(.headSha == \"$sha\") | \"\(.databaseId) \(.status) \(.conclusion)\"" | head -n 1)
    if [ -n "$run" ]; then
      read -r id status conclusion <<<"$run"
      if [ "$status" != completed ]; then
        info "La CI de $short tourne, j'attends son verdict (2 à 4 minutes)..."
        gh run watch "$id" --exit-status --interval 15 >/dev/null 2>&1
        conclusion=$(gh run view "$id" --json conclusion --jq .conclusion)
      fi
      if [ "$conclusion" = success ]; then ok "CI verte sur $short"; return 0; fi
      die "la CI de $short a échoué ($conclusion). Détail : gh run view $id
  Si c'est un raté passager (polices Google injoignables...), relance-la :
  gh run rerun $id --failed"
    fi
    sleep 5 # la CI démarre quelques secondes après la fusion
  done
  die "aucune CI trouvée pour $short au bout de 2 minutes."
}

# ═══════════════════════════════════════════════════════════════════════

printf '\033[1mMon Petit Grenier · déploiement vers %s\033[0m\n' "$NAS_HOST"
[ "$DRY_RUN" -eq 1 ] && warn "Mode essai : rien ne sera fusionné, envoyé ni redémarré."
for tool in git gh ssh scp tar base64 curl; do
  command -v "$tool" >/dev/null || die "$tool introuvable."
done

# --- 1) Fusion de la PR ----------------------------------------------------
if [ "$PR" -gt 0 ]; then
  step "PR n° $PR"
  pr_info=$(gh pr view "$PR" --json title,state,mergeable,baseRefName \
    --jq '"\(.state)\t\(.mergeable)\t\(.baseRefName)\t\(.title)"') || die "PR n° $PR introuvable."
  IFS=$'\t' read -r pr_state pr_mergeable pr_base pr_title <<<"$pr_info"
  info "« $pr_title »"
  if [ "$pr_state" = MERGED ]; then
    ok "déjà fusionnée"
  else
    [ "$pr_state" = OPEN ] || die "la PR n° $PR est fermée sans avoir été fusionnée."
    [ "$pr_base" = main ] || die "la PR n° $PR ne vise pas main ($pr_base)."
    [ "$pr_mergeable" != CONFLICTING ] || die "la PR n° $PR a des conflits avec main."
    state=$(pr_checks_state "$PR")
    if [ "$state" = pending ]; then
      info "Sa CI tourne encore, j'attends..."
      gh pr checks "$PR" --watch --interval 15 >/dev/null 2>&1
      state=$(pr_checks_state "$PR")
    fi
    [ "$state" = success ] || die "la CI de la PR n° $PR n'est pas verte. Détail : gh pr checks $PR"
    ok "CI de la PR verte"
    if [ "$DRY_RUN" -eq 1 ]; then
      warn "essai : la PR n'est pas fusionnée, la suite montre l'état actuel de main"
    else
      confirm "Fusionner la PR n° $PR dans main ?"
      gh pr merge "$PR" --merge || die "la fusion a échoué."
      ok "PR fusionnée"
    fi
  fi
fi

# --- 2) Version à déployer : main, validée par la CI -----------------------
step "Version à déployer"
git fetch --quiet origin main || die "impossible de joindre GitHub (git fetch)."
target=$(git rev-parse origin/main)
short=${target:0:7}
# Numéro stable sur la première branche de l’historique de main.
[ "$(git rev-parse --is-shallow-repository)" = false ] || die "historique git incomplet : git fetch --unshallow avant de déployer."
revision=$(git rev-list --first-parent --count "$target") || die "impossible de compter les commits de main."
case "$revision" in ''|*[!0-9]*|0) die "numéro de version invalide." ;; esac
version="v0.$revision"
info "main = $(git log -1 --format='%h %s' "$target") ($version)"
wait_main_ci "$target"

# --- 3) Version en service sur le NAS, et ce qui change --------------------
step "Version en service sur le NAS"
# .deployed-commit (posé par ce script ou par deploy.ps1) ; à défaut, la
# branche du .git présent dans le dossier (les tout premiers déploiements).
probe_script() {
  echo "cd $(quote_sh "$REMOTE_DIR") || exit 4"
  cat <<'EOF'
if [ -f .deployed-commit ]; then cat .deployed-commit; exit 0; fi
r=$(sed -n 's/^ref: //p' .git/HEAD 2>/dev/null)
[ -n "$r" ] && { cat ".git/$r" 2>/dev/null || grep " $r\$" .git/packed-refs | cut -d' ' -f1; }
# Ni l'un ni l'autre : version inconnue, ce n'est pas une erreur de connexion.
exit 0
EOF
}
probe=$(probe_script | nas)
code=$?
[ "$code" -eq 4 ] && die "dossier $REMOTE_DIR introuvable sur le NAS."
if [ "$code" -ne 0 ]; then
  if printf '%s' "$probe" | grep -qE 'banner|Bad Request|HTTP/'; then
    die "le port $NAS_PORT du NAS répond en HTTP, pas en SSH (interface web ?). Le port SSH est en général 22."
  fi
  die "connexion au NAS impossible :
  $probe"
fi
deployed=$(printf '%s\n' "$probe" | grep -E '^[0-9a-f]{40}$' | tail -n 1)

if [ "$deployed" = "$target" ]; then ok "le NAS est déjà à jour ($short)."; exit 0; fi

deleted=""
if [ -n "$deployed" ] && git cat-file -e "$deployed^{commit}" 2>/dev/null; then
  info "en service : $(git log -1 --format='%h %s' "$deployed")"
  count=$(git rev-list --count "$deployed..$target")
  info "$count commit(s) à déployer :"
  git log --oneline "$deployed..$target" | head -n 15 | sed 's/^/    /'
  [ "$count" -gt 15 ] && info "  ... et $((count - 15)) autres"
  migrations=$(git diff --name-only "$deployed" "$target" -- prisma/migrations | grep 'migration\.sql$')
  if [ -n "$migrations" ]; then
    warn "$(printf '%s\n' "$migrations" | wc -l | tr -d ' ') migration(s) de base, appliquée(s) au redémarrage :"
    printf '%s\n' "$migrations" | sed 's/^/    /'
  else
    ok "aucune migration de base"
  fi
  # --no-renames : un fichier déplacé (ex. une page passée dans un groupe
  # de routes) est vu comme un renommage, et son ancien chemin resterait
  # sur le NAS. Deux pages pour la même adresse, et le build échoue.
  deleted=$(git diff --no-renames --name-only --diff-filter=D "$deployed" "$target")
  if [ -n "$deleted" ]; then
    info "$(printf '%s\n' "$deleted" | wc -l | tr -d ' ') fichier(s) retiré(s) du dépôt, supprimé(s) sur le NAS."
  fi
else
  warn "version en service inconnue : liste des changements indisponible, et les fichiers retirés du dépôt ne seront pas supprimés cette fois."
fi

if [ "$DRY_RUN" -eq 1 ]; then
  printf "\n\033[32mEssai terminé : rien n'a été modifié.\033[0m\n"
  exit 0
fi

echo
confirm "Déployer $short sur le NAS ?"

# --- 4) Sauvegarde vérifiée, avant de toucher à quoi que ce soit -----------
if [ "$SKIP_BACKUP" -eq 1 ]; then
  warn "sauvegarde sautée (--skip-backup)"
else
  NAS_HOST=$NAS_HOST NAS_PORT=$NAS_PORT REMOTE_DIR=$REMOTE_DIR ./backup.sh ||
    die "pas de sauvegarde vérifiée : déploiement annulé par prudence."
fi

# --- 5) Archive du commit exact, avec son marqueur ---------------------------
step "Archive $ARCHIVE_NAME"
# Fabriquée par git depuis le commit validé, pas depuis le dossier de
# travail : ni fichier en cours d'édition, ni .env local, ni node_modules.
workdir=$(mktemp -d)
trap 'rm -rf "$workdir"' EXIT
archive="$workdir/$ARCHIVE_NAME"
git archive --format=tar.gz --add-virtual-file=".deploy-pending:$target" -o "$archive" "$target" ||
  die "git archive a échoué."
in_archive=$(tar -xzOf "$archive" .deploy-pending)
[ "$in_archive" = "$target" ] || die "l'archive porte le marqueur $in_archive, attendu $target."
ok "archive prête ($short, $(($(wc -c <"$archive") / 1024)) Ko)"

# --- 6) Transfert (scp -O : le SFTP d'UGOS ne voit pas /tmp) ---------------
step "Transfert vers $NAS_HOST:/tmp"
scp -O -P "$NAS_PORT" "$archive" "$NAS_HOST:/tmp/$ARCHIVE_NAME" || die "scp a échoué."
ok "archive transférée"

# --- 7) Sur le NAS : extraction, marqueur, copie vérifiée, build, santé ----
step "Extraction, vérification, copie, build et santé"

# Le script distant : d'abord les valeurs de ce déploiement, puis la
# suppression des fichiers retirés du dépôt, puis la logique (fixe, sans
# substitution locale).
remote_values() {
  echo "REMOTE_DIR=$(quote_sh "$REMOTE_DIR")"
  echo "TARGET=$target"
  echo "SHORT=$short"
  echo "VERSION=$version"
  echo "ARCHIVE_NAME=$ARCHIVE_NAME"
  echo "DOCKER=$(quote_sh "$DOCKER")"
  echo "CONTAINER=$CONTAINER"
  echo "supprimer_fichiers_retires() {"
  echo "  :"
  if [ -n "$deleted" ]; then
    printf '%s\n' "$deleted" | while IFS= read -r f; do echo "  rm -f -- $(quote_sh "$f")"; done
  fi
  echo "}"
}

remote_logic() {
  cat <<'EOF'
set -e
cd "$REMOTE_DIR"
SRC=/tmp/mpg-deploy
echo '-> Extraction dans /tmp...'
rm -rf "$SRC" && mkdir "$SRC"
tar -xzf "/tmp/$ARCHIVE_NAME" -C "$SRC"
rm -f "/tmp/$ARCHIVE_NAME"
GOT=$(cat "$SRC/.deploy-pending")
if [ "$GOT" != "$TARGET" ]; then
  echo "MARQUEUR KO : l'archive porte $GOT, attendu $TARGET -- rien copié"; exit 3
fi
echo "   OK  marqueur vérifié ($SHORT)"

# Contrôle préalable : tout ce que la copie va écraser doit être
# modifiable. Sinon on s'arrête AVANT d'avoir copié quoi que ce soit.
bad=0
while IFS= read -r f; do
  if [ -e "$f" ] && [ ! -w "$f" ]; then echo "   non modifiable : $f"; bad=1; fi
done < <(cd "$SRC" && find . -mindepth 1 | sed 's|^\./||')
if [ $bad -ne 0 ]; then echo '   ECHEC  droits insuffisants : rien copié'; exit 4; fi

echo "-> Copie dans le dossier de l'app..."
cp -r "$SRC/." ./
supprimer_fichiers_retires
# Vérification : chaque fichier de l'archive est identique sur le NAS.
diffs=$(cd "$SRC" && find . -type f | while IFS= read -r f; do cmp -s "$f" "$OLDPWD/$f" || echo "$f"; done | wc -l)
if [ "$diffs" -ne 0 ]; then echo "   ECHEC  $diffs fichier(s) différent(s) après copie"; exit 7; fi
rm -rf "$SRC"
echo '   OK  copie vérifiée'

# Le dossier des livrets : le conteneur y écrit sous un autre utilisateur.
mkdir -p rulebooks && chmod 777 rulebooks

# Tous les services : l'app est reconstruite, et un service dont la
# configuration a changé (la sauvegarde, par exemple) est recréé.
# Postgres, inchangé, n'est pas touché.
echo "-> Reconstruction de l'image et redémarrage (quelques minutes)..."
MPG_BUILD_VERSION="$VERSION" MPG_BUILD_COMMIT="$GOT" $DOCKER compose up -d --build
echo "-> Attente du feu vert de l'app (migrations comprises)..."
i=0
s=inconnu
while [ $i -lt 60 ]; do
  s=$($DOCKER inspect --format '{{.State.Health.Status}}' "$CONTAINER" 2>/dev/null || echo inconnu)
  if [ "$s" = healthy ]; then
    mv -f .deploy-pending .deployed-commit
    echo '   OK  application en bonne santé'
    exit 0
  fi
  if [ "$s" = unhealthy ]; then break; fi
  sleep 5
  i=$((i + 1))
done
echo "   ECHEC  l'app ne répond pas correctement (état : $s). Derniers journaux :"
$DOCKER compose logs --tail 60 app
exit 1
EOF
}

# Appel direct (et non via nas()) : le build dure plusieurs minutes, sa
# progression s'affiche en direct.
payload=$( { remote_values; remote_logic; } | nas_payload)
ssh -p "$NAS_PORT" "$NAS_HOST" "echo $payload | base64 -d | bash"
code=$?
if [ "$code" -eq 3 ] || [ "$code" -eq 4 ]; then
  die "rien n'a été copié : l'ancienne version tourne toujours (détail au-dessus)."
fi
if [ "$code" -ne 0 ]; then
  printf '\n\033[31mECHEC : le déploiement a échoué sur le NAS (détail juste au-dessus).\033[0m\n'
  printf '\033[31mLa base a été sauvegardée avant : backups/ sur le NAS, et une copie sur ce Mac.\033[0m\n'
  exit 1
fi

# --- 8) Vérification depuis ce Mac -----------------------------------------
if [ -n "$APP_URL" ]; then
  step "Vérification depuis ce Mac"
  if status=$(curl -fsS -o /dev/null -w '%{http_code}' --max-time 15 "${APP_URL%/}/api/health"); then
    ok "$APP_URL répond ($status)"
  else
    warn "$APP_URL ne répond pas depuis ce Mac."
  fi
fi

printf '\n\033[32mDéployé : %s\033[0m\n' "$(git log -1 --format='%h %s' "$target")"
printf "\033[32m-> Recharge l'app (sur iPhone : ferme-la complètement puis rouvre-la).\033[0m\n"
