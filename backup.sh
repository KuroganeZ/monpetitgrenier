#!/usr/bin/env bash
# Sauvegarde/restauration vérifiée du dump et copie privée des PDF/WebP,
# version Mac de backup.ps1. Les originaux et leurs ACL restent inchangés.
# Compatible avec le bash 3.2 livré avec macOS.
# Réglages : NAS_HOST, NAS_PORT, REMOTE_DIR, LOCAL_DIR, KEEP.
set -uo pipefail
umask 077

NAS_HOST=${NAS_HOST:-Thibault@192.168.1.92}
NAS_PORT=${NAS_PORT:-22}
REMOTE_DIR=${REMOTE_DIR:-/volume1/docker/monpetitgrenier}
LOCAL_DIR=${LOCAL_DIR:-$HOME/Documents/Sauvegardes/MonPetitGrenier}
KEEP=${KEEP:-30}

cd "$(dirname "$0")" || exit 1
# Sécurité du protocole SCP classique et des commandes NAS construites.
if [[ ! "$NAS_HOST" =~ ^([A-Za-z0-9_][A-Za-z0-9._-]*@)?[A-Za-z0-9][A-Za-z0-9.-]*$ ]] ||
   [[ ! "$REMOTE_DIR" =~ ^/[A-Za-z0-9._/-]+$ || "$REMOTE_DIR" =~ (^|/)\.\.?(/|$) || "$REMOTE_DIR" =~ ^/+$ ]] ||
   [[ ! "$NAS_PORT" =~ ^[1-9][0-9]{0,4}$ || ! "$KEEP" =~ ^[1-9][0-9]*$ ]] || [ "$NAS_PORT" -gt 65535 ]; then
  echo 'ECHEC configuration de sauvegarde invalide' >&2
  exit 2
fi
# shellcheck source=ops/backup-assets.sh
source ops/backup-assets.sh

printf '\n\033[36m=== Sauvegarde de la base ===\033[0m\n'
source_b64=$(base64 < ops/backup-assets-manifest.cjs | tr -d '\n') || exit 1
payload=$( { printf "cd '%s' || exit 4\nASSET_SOURCE_B64='%s'\n" "$REMOTE_DIR" "$source_b64"; cat ops/sauvegarde.sh; } | base64 | tr -d '\n') || exit 1

log=$(mktemp) || exit 1
manifest_file=$(mktemp) || { rm -f -- "$log"; exit 1; }
trap 'rm -f -- "$log" "$manifest_file"' EXIT
ssh -p "$NAS_PORT" -o ConnectTimeout=10 "$NAS_HOST" "echo $payload | base64 -d | bash" 2>&1 |
  tee "$log" |
  sed -E '/^FICHIER=|^ASSET=|^ASSET-COUNT=|^ASSET-END=|^DUMP=|post-quantum|store now|upgraded/d; s/^/  /'
if [ "${PIPESTATUS[0]}" -ne 0 ]; then
  backup_error 'la sauvegarde ou sa vérification a échoué.'
  exit 1
fi
if ! parse_backup_manifest; then
  backup_error 'manifeste du NAS absent ou invalide.'
  exit 1
fi

echo '-> Copie vérifiée du dump sur ce Mac...'
mkdir -p "$LOCAL_DIR" || exit 1
if ! copy_verified "$remote_dump" "$LOCAL_DIR" "$(basename "$remote_dump")" "$dump_bytes" "$dump_sha"; then
  backup_error 'copie du dump impossible.'
  exit 1
fi
printf '\033[32m   OK  %s\033[0m\n' "$LOCAL_DIR/$(basename "$remote_dump")"

echo '-> Copie vérifiée des livrets et visuels privés...'
books_dir="$LOCAL_DIR/livrets"
mkdir -p "$books_dir" || exit 1
if ! copy_private_assets || ! write_manifest_receipt; then
  backup_error 'sauvegarde incomplète ; dump conservé, aucune rotation.'
  exit 1
fi

# Seuls les dumps et leurs preuves de transfert sont soumis à la rotation.
ls -t "$LOCAL_DIR"/monpetitgrenier-*.sql.gz 2>/dev/null |
  tail -n +"$((KEEP + 1))" |
  while IFS= read -r old; do rm -f -- "$old" "$old.assets.manifest"; done
exit 0
