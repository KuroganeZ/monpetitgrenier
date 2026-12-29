#!/usr/bin/env bash
# Sauvegarde la base de Mon Petit Grenier, puis PROUVE qu'elle se
# restaure : le dump est rechargé dans une base Postgres temporaire, et
# on compare le nombre de jeux, soirées, parties et participants avec la
# base en service. Une sauvegarde jamais relue n'est qu'un espoir.
#
# Lancé sur le NAS par backup.ps1 ou backup.sh (et donc par deploy.ps1
# ou deploy.sh), depuis le dossier de l'app. Ne touche jamais à la base
# en service : la base temporaire tourne dans un conteneur à part, sans
# réseau, supprimé à la fin avec son volume (rm -fv), quoi qu'il arrive.
#
# Sortie : la dernière ligne est « FICHIER=<chemin du dump> », pour que
# backup.ps1 / backup.sh sache quoi rapatrier sur l'ordinateur.
#
# Pas de sudo : l'utilisateur SSH est dans le groupe docker.

set -euo pipefail

: "${ASSET_SOURCE_B64:?Manifeste de sauvegarde absent}"

DB_CONTAINER=monpetitgrenier-postgres
BACKUP_CONTAINER=monpetitgrenier-postgres-backup
VERIF="mpg-verif-sauvegarde-$$-$RANDOM"
TABLES="Game Night Play Participant"

echo "-> Sauvegarde de la base..."
docker exec "$BACKUP_CONTAINER" /backup.sh > /dev/null
FILE=$(readlink -f backups/last/monpetitgrenier-latest.sql.gz)
echo "   OK  $(basename "$FILE") ($(du -k "$FILE" | cut -f1) Ko)"
initial_sha=$(sha256sum "$FILE" | cut -d ' ' -f1)

# Mêmes utilisateur, base et image que la base en service.
U=$(docker exec "$DB_CONTAINER" printenv POSTGRES_USER)
DB=$(docker exec "$DB_CONTAINER" printenv POSTGRES_DB)
IMAGE=$(docker inspect --format '{{.Config.Image}}' "$DB_CONTAINER")

echo "-> Vérification : restauration dans une base temporaire..."
docker run -d --name "$VERIF" --network none \
  -e POSTGRES_USER="$U" -e POSTGRES_PASSWORD=verif -e POSTGRES_DB=verif \
  "$IMAGE" > /dev/null
trap 'docker rm -fv "$VERIF" > /dev/null 2>&1 || true' EXIT

# L'image démarre un premier serveur pour s'initialiser, l'arrête, puis
# lance le vrai : on attend la fin de l'initialisation avant de charger.
ready=0
for _ in $(seq 1 90); do
  if docker logs "$VERIF" 2>&1 | grep -q "PostgreSQL init process complete" &&
     docker exec "$VERIF" pg_isready -q -U "$U" -d verif; then
    ready=1
    break
  fi
  sleep 1
done
if [ "$ready" -ne 1 ]; then
  echo "   ECHEC  la base temporaire n'a pas démarré"
  exit 5
fi

gunzip -c "$FILE" |
  docker exec -i "$VERIF" psql -q -v ON_ERROR_STOP=1 -U "$U" -d verif > /dev/null

count() {
  docker exec "$1" psql -U "$U" -d "$2" -tAc "select count(*) from public.\"$3\""
}

summary=""
fail=0
for t in $TABLES; do
  live=$(count "$DB_CONTAINER" "$DB" "$t")
  saved=$(count "$VERIF" verif "$t")
  if [ "$live" != "$saved" ]; then
    echo "   ECHEC  $t : $live en service, $saved dans la sauvegarde"
    fail=1
  fi
  summary="$summary $t=$saved"
done
if [ "$fail" -ne 0 ]; then
  echo "   (si quelqu'un utilisait l'app à cet instant, relance simplement)"
  exit 6
fi
echo "   OK  sauvegarde restaurable, identique à la base en service :$summary"
# Le manifeste est lu depuis le conteneur app (UID 1001, accès aux
# WebP 0600) ; les références viennent de la base RESTAURÉE, pas de la
# base vivante. Un fichier référencé mais absent est un échec.
echo "-> Vérification du stockage privé (livrets et visuels)..."
manifest_js=$(printf '%s' "$ASSET_SOURCE_B64" | base64 -d)
{
  docker exec "$VERIF" psql -X -U "$U" -d verif -v ON_ERROR_STOP=1 -tAc \
    "select json_build_object('type','pdf','name',\"storedName\",'bytes',\"sizeBytes\") from public.\"GameRulebook\"" || exit 8
  docker exec "$VERIF" psql -X -U "$U" -d verif -v ON_ERROR_STOP=1 -tAc \
    "select json_build_object('type','guide','gameId',\"gameId\",'pack',content->'apprentissageV1') from public.\"RulesGuide\" where content->'apprentissageV1' is not null and content->'apprentissageV1' <> 'null'::jsonb" || exit 8
} | docker exec -i --user 1001:1001 monpetitgrenier node -e "$manifest_js" -- manifest

# Empreinte du dump vérifié, contrôlée après transfert sur le poste.
dump_bytes=$(wc -c < "$FILE" | tr -d '[:space:]')
dump_sha=$(sha256sum "$FILE" | cut -d ' ' -f1)
if [ "$initial_sha" != "$dump_sha" ]; then
  echo "ECHEC dump modifié pendant sa vérification"
  exit 8
fi
printf 'DUMP=%s:%s\n' "$dump_bytes" "$dump_sha"
echo "FICHIER=$FILE"
