#!/usr/bin/env bash
# Sauvegarde la base de Mon Petit Grenier, vérifie qu'elle se restaure,
# et en garde une copie sur ce Mac. Version Mac de backup.ps1.
#
#   1. Sur le NAS (ops/sauvegarde.sh) : dump de la base, rechargé dans une
#      base Postgres temporaire, et comparé à la base en service (jeux,
#      soirées, parties, participants). La base en service n'est que lue.
#   2. Copie du dump sur ce Mac, dans ~/Documents/Sauvegardes/MonPetitGrenier :
#      si le disque du NAS lâche, l'historique ne part pas avec lui. Les
#      30 copies les plus récentes sont gardées.
#
# Lancé aussi par deploy.sh avant chaque déploiement. Pas de mot de passe :
# clé SSH (phrase secrète gardée dans le trousseau), et l'utilisateur SSH
# est dans le groupe docker.
#
# Utilisation :
#   ./backup.sh
#
# Réglages (variables d'environnement, valeurs par défaut ci-dessous) :
#   NAS_HOST, NAS_PORT, REMOTE_DIR, LOCAL_DIR, KEEP

# Compatible avec le bash 3.2 livré avec macOS.
set -uo pipefail

NAS_HOST=${NAS_HOST:-Thibault@192.168.1.92}
NAS_PORT=${NAS_PORT:-22}
REMOTE_DIR=${REMOTE_DIR:-/volume1/docker/monpetitgrenier}
LOCAL_DIR=${LOCAL_DIR:-$HOME/Documents/Sauvegardes/MonPetitGrenier}
KEEP=${KEEP:-30}

cd "$(dirname "$0")" || exit 1

printf '\n\033[36m=== Sauvegarde de la base ===\033[0m\n'

# Le script bash part en base64, comme depuis le PC : aucun guillemet
# abîmé en route, et la même commande côté NAS.
payload=$( { printf "cd '%s' || exit 4\n" "$REMOTE_DIR"; cat ops/sauvegarde.sh; } | base64 | tr -d '\n')

# Sortie affichée au fil de l'eau ET gardée pour y lire FICHIER=. Les
# avertissements d'OpenSSH sur l'échange de clés sont masqués.
log=$(mktemp)
trap 'rm -f "$log"' EXIT
ssh -p "$NAS_PORT" -o ConnectTimeout=10 "$NAS_HOST" "echo $payload | base64 -d | bash" 2>&1 |
  tee "$log" |
  grep --line-buffered -vE '^FICHIER=|post-quantum|store now|upgraded' |
  sed -l 's/^/  /'
if [ "${PIPESTATUS[0]}" -ne 0 ]; then
  printf '\n\033[31mECHEC : la sauvegarde ou sa vérification a échoué (détail au-dessus).\033[0m\n'
  exit 1
fi

file=$(grep '^FICHIER=' "$log" | tail -n 1 | sed 's/^FICHIER=//')
if [ -z "$file" ]; then
  printf "\n\033[31mECHEC : le NAS n'a pas indiqué quel fichier rapatrier.\033[0m\n"
  exit 1
fi

echo "-> Copie sur ce Mac..."
mkdir -p "$LOCAL_DIR"
# -O : l'ancien protocole SCP, le SFTP d'UGOS ne voit pas tout le disque.
if ! scp -O -q -P "$NAS_PORT" "$NAS_HOST:$file" "$LOCAL_DIR/"; then
  printf '\n\033[31mECHEC : copie sur le Mac impossible (la sauvegarde reste sur le NAS).\033[0m\n'
  exit 1
fi
printf '\033[32m   OK  %s\033[0m\n' "$LOCAL_DIR/$(basename "$file")"

# Les livrets PDF ne sont pas dans la base. On ne recopie que ceux qui
# manquent ici (leurs noms sont uniques et ne changent jamais), et on ne
# supprime rien : un livret retiré par erreur reste récupérable. Pas de
# rsync : celui d'UGOS refuse ce chemin, comme son SFTP (d'où scp -O).
# Un échec n'annule pas la sauvegarde de la base, qui a réussi.
echo "-> Copie des livrets de règles..."
mkdir -p "$LOCAL_DIR/livrets"
if names=$(ssh -p "$NAS_PORT" -o ConnectTimeout=10 "$NAS_HOST" "ls -1 $REMOTE_DIR/rulebooks" 2>/dev/null); then
  copied=0
  failed=0
  for name in $names; do
    [ -f "$LOCAL_DIR/livrets/$name" ] && continue
    if scp -O -q -P "$NAS_PORT" "$NAS_HOST:$REMOTE_DIR/rulebooks/$name" "$LOCAL_DIR/livrets/" 2>/dev/null; then
      copied=$((copied + 1))
    else
      failed=$((failed + 1))
    fi
  done
  if [ "$failed" -eq 0 ]; then
    printf '\033[32m   OK  %s nouveau(x) livret(s), %s\033[0m\n' "$copied" "$LOCAL_DIR/livrets"
  else
    printf '\033[33m   !   %s livret(s) non copié(s)\033[0m\n' "$failed"
  fi
else
  printf '\033[33m   !   livrets non copiés (dossier absent sur le NAS ?)\033[0m\n'
fi

# Rotation locale : les $KEEP plus récentes suffisent. Les noms de dump
# n'ont pas d'espace (monpetitgrenier-AAAAMMJJ-HHMMSS.sql.gz).
ls -t "$LOCAL_DIR"/monpetitgrenier-*.sql.gz 2>/dev/null |
  tail -n +"$((KEEP + 1))" |
  while IFS= read -r old; do rm -f "$old"; done
exit 0
