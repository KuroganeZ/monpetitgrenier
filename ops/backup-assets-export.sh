#!/usr/bin/env bash
# Exporter SEULEMENT les fichiers demandés dans un dossier 0700, créé
# par l'utilisateur SSH ; l'app lit elle-même ses fichiers 0600 (UID 1001).
# Le poste client contrôle taille/SHA, publie sans écrasement et nettoie.
set -euo pipefail
umask 077

# ASSET_SOURCE_B64 et ASSET_NAMES sont ajoutés en tête par le client.
: "${ASSET_SOURCE_B64:?}"
: "${ASSET_NAMES:?}"
read -r -a names <<< "$ASSET_NAMES"
if [ "${#names[@]}" -lt 1 ] || [ "${#names[@]}" -gt 24 ]; then
  echo "ECHEC nombre de fichiers d'export invalide" >&2
  exit 7
fi

for name in "${names[@]}"; do
  if [[ ! "$name" =~ ^([a-z0-9_-]{1,128}\.pdf|guide-[a-f0-9]{64}\.webp)$ || "$name" =~ ^(con|prn|aux|nul|com[1-9]|lpt[1-9])\.pdf$ ]]; then
    echo "ECHEC nom de fichier privé invalide" >&2
    exit 7
  fi
done

source_js=$(printf '%s' "$ASSET_SOURCE_B64" | base64 -d)
stage=$(mktemp -d /tmp/mpg-backup-assets.XXXXXXXX)
cleanup() {
  # Chemin créé par mktemp, liste de noms validée : pas de suppression récursive.
  for name in "${names[@]}"; do rm -f -- "$stage/$name"; done
  rmdir -- "$stage"
}
trap cleanup EXIT
for name in "${names[@]}"; do
  docker exec --user 1001:1001 monpetitgrenier node -e "$source_js" -- export "$name" > "$stage/$name"
done
# Le poste client peut maintenant copier les fichiers avec scp, même si
# son UID ne peut pas lire les originaux dans le volume. Rien à chmod.
trap - EXIT
printf 'STAGE=%s\n' "$stage"
