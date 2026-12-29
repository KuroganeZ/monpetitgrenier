#!/usr/bin/env bash
# Recette hors NAS : le vrai backup.sh appelle les vrais scripts distants
# via un SSH simulé ; Docker/Postgres sont les seuls services simulés.
# Le Node du manifeste et de l'export, le gzip, les fichiers et les SHA
# sont réels. Aucun programme réseau ou conteneur réel n'est lancé.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

fixture=$(mktemp -d /tmp/mpg-r36-shell.XXXXXXXX)
cleanup_fixture() {
  [[ "$fixture" =~ ^/tmp/mpg-r36-shell\.[A-Za-z0-9]{8}$ ]] || return 1
  rm -rf -- "$fixture"
}
trap cleanup_fixture EXIT

dump=monpetitgrenier-20261229-200000.sql.gz
asset="guide-$(node -p 'require("crypto").createHash("sha256").update(JSON.stringify(["test-game","v1","piece"])).digest("hex")').webp"
old_asset="guide-$(node -p '"a".repeat(64)').webp"
export dump asset old_asset

readlink() {
  if [ "$*" = '-f backups/last/monpetitgrenier-latest.sql.gz' ]; then
    printf '%s\n' "$MPG_FIXTURE_SOURCE/backups/$dump"
  else
    command readlink "$@"
  fi
}
sha256sum() {
  if command -v shasum >/dev/null 2>&1; then shasum -a 256 "$@"; else command sha256sum "$@"; fi
}
docker() {
  local args=" $* "
  if [[ "$args" == *' node -e '* ]]; then
    [[ "$args" == *'--user 1001:1001 monpetitgrenier node -e '* ]] || return 92
    while [ "$1" != node ]; do shift; done
    shift
    # Node natif sur Git Bash Windows exige un chemin absolu Windows.
    local dir="$MPG_FIXTURE_SOURCE/rulebooks"
    if command -v cygpath >/dev/null 2>&1; then dir=$(cygpath -w "$dir"); fi
    RULEBOOKS_DIR="$dir" node "$@"
    return $?
  fi
  case "$1" in
    inspect) echo postgres:16-alpine ;;
    rm|run) : ;; # conteneur de restauration FICTIF
    logs) echo 'PostgreSQL init process complete' ;;
    exec)
      case "$args" in
        *' /backup.sh '*) : ;;
        *' printenv POSTGRES_USER '*) echo fixture_user ;;
        *' printenv POSTGRES_DB '*) echo fixture_db ;;
        *' pg_isready '*) : ;;
        *' psql -q -v ON_ERROR_STOP=1 '*)
          [ "$(cat)" = 'synthetic database restore' ] || return 93
          echo restore >> "$MPG_FIXTURE_TRACE" ;;
        *'select count('*) echo 1 ;;
        *GameRulebook*) cat "$MPG_FIXTURE_SOURCE/pdf-ref.jsonl" ;;
        *RulesGuide*) cat "$MPG_FIXTURE_SOURCE/guide-ref.jsonl" ;;
        *) echo "Unexpected fake Docker operation" >&2; return 94 ;;
      esac ;;
    *) return 95 ;;
  esac
}
ssh() {
  [[ " $* " == *' test@r36.invalid '* ]] || return 96
  local cmd="${!#}" output status stage
  if [[ "$cmd" =~ ^echo[[:space:]][A-Za-z0-9+/=]+[[:space:]]\|[[:space:]]base64[[:space:]]-d[[:space:]]\|[[:space:]]bash$ ]]; then
    output=$(bash -c "$cmd")
    status=$?
    stage=$(printf '%s\n' "$output" | sed -n 's/^STAGE=//p')
    if [ -n "$stage" ]; then
      [[ "$stage" =~ ^/tmp/mpg-backup-assets\.[A-Za-z0-9]{8}$ ]] || return 97
      # Linux : contrôle effectif des permissions privées sans les modifier.
      if [ "$(uname -s)" = Linux ]; then [ "$(stat -c %a "$stage")" = 700 ] || return 98; fi
      printf '%s\n' "$stage" >> "$MPG_FIXTURE_TRACE"
    fi
    printf '%s\n' "$output"
    return "$status"
  elif [[ "$cmd" == 'rm -f -- '* && "$cmd" == *' && rmdir -- '* && "$cmd" == *'/tmp/mpg-backup-assets.'* ]]; then
    echo cleanup >> "$MPG_FIXTURE_TRACE"
    bash -c "$cmd"
  else
    echo 'Unexpected fake SSH command' >&2
    return 99
  fi
}
scp() {
  local all=("$@") source destination remote name
  source=${all[$#-2]}; destination=${all[$#-1]}
  [[ "$source" == test@r36.invalid:* && "$destination" == "$MPG_FIXTURE_LOCAL/"* ]] || return 100
  remote=${source#test@r36.invalid:}
  name=${remote##*/}
  # Même si le fichier original est lisible pour la fixture, reproduire
  # exactement le refus SCP de l'UID SSH sur le WebP 0600.
  [[ "$remote" == "$MPG_FIXTURE_SOURCE/backups/"* || "$remote" == /tmp/mpg-backup-assets.*/* ]] || return 101
  echo "copy=$name" >> "$MPG_FIXTURE_TRACE"
  cp -- "$remote" "$destination" || return 102
  if [ "$MPG_FIXTURE_SCENARIO" = corrupt ] && [[ "$name" == *.webp ]]; then printf 'corruption' >> "$destination"; fi
  return 0
}
export -f readlink sha256sum docker ssh scp

for scenario in success collision corrupt missing; do
  export MPG_FIXTURE_SCENARIO="$scenario"
  export MPG_FIXTURE_SOURCE="$fixture/$scenario/source"
  export MPG_FIXTURE_LOCAL="$fixture/$scenario/destination avec espaces"
  export MPG_FIXTURE_TRACE="$fixture/$scenario/trace.log"
  export NAS_HOST=test@r36.invalid NAS_PORT=22 REMOTE_DIR="$MPG_FIXTURE_SOURCE" LOCAL_DIR="$MPG_FIXTURE_LOCAL" KEEP=1
  mkdir -p "$MPG_FIXTURE_SOURCE/backups" "$MPG_FIXTURE_SOURCE/rulebooks" "$MPG_FIXTURE_LOCAL/livrets"
  printf 'synthetic database restore' | gzip > "$MPG_FIXTURE_SOURCE/backups/$dump"
  printf 'new asset' > "$MPG_FIXTURE_SOURCE/rulebooks/$asset"
  chmod 600 "$MPG_FIXTURE_SOURCE/rulebooks/$asset"
  printf 'old asset' > "$MPG_FIXTURE_SOURCE/rulebooks/$old_asset"
  printf 'sample pdf' > "$MPG_FIXTURE_SOURCE/rulebooks/book.pdf"
  printf '{"type":"guide","gameId":"test-game","pack":{"version":"v1","configurations":[{"materiel":[{"visuels":[{"assetId":"piece"}]}],"etapes":[]}]}}\n' > "$MPG_FIXTURE_SOURCE/guide-ref.jsonl"
  printf '{"type":"pdf","name":"book.pdf","bytes":10}\n' > "$MPG_FIXTURE_SOURCE/pdf-ref.jsonl"
  printf 'historical' > "$MPG_FIXTURE_LOCAL/livrets/historical.pdf"
  printf 'old asset' > "$MPG_FIXTURE_LOCAL/livrets/$old_asset"
  printf 'previous backup' > "$MPG_FIXTURE_LOCAL/monpetitgrenier-20261228-200000.sql.gz"
  touch -t 202612282000 "$MPG_FIXTURE_LOCAL/monpetitgrenier-20261228-200000.sql.gz"
  if [ "$scenario" = collision ]; then printf 'local conflicting asset' > "$MPG_FIXTURE_LOCAL/livrets/$old_asset"; fi
  if [ "$scenario" = missing ]; then rm -- "$MPG_FIXTURE_SOURCE/rulebooks/$asset"; fi
  previous=$(cat "$MPG_FIXTURE_LOCAL/livrets/$old_asset")
  if bash ./backup.sh > "$fixture/$scenario/output.log" 2>&1; then code=0; else code=$?; fi
  if [ "$scenario" = success ]; then
    if [ "$code" -ne 0 ]; then cat "$fixture/$scenario/output.log"; exit 1; fi
    cmp "$MPG_FIXTURE_LOCAL/$dump" "$MPG_FIXTURE_SOURCE/backups/$dump"
    cmp "$MPG_FIXTURE_LOCAL/livrets/$asset" "$MPG_FIXTURE_SOURCE/rulebooks/$asset"
    cmp "$MPG_FIXTURE_LOCAL/livrets/book.pdf" "$MPG_FIXTURE_SOURCE/rulebooks/book.pdf"
    [ -f "$MPG_FIXTURE_LOCAL/$dump.assets.manifest" ]
    [ ! -e "$MPG_FIXTURE_LOCAL/monpetitgrenier-20261228-200000.sql.gz" ]
    ! grep -Fxq "copy=$old_asset" "$MPG_FIXTURE_TRACE"
    grep -Fxq restore "$MPG_FIXTURE_TRACE"
    # La seconde sauvegarde ne transfère aucun fichier, exactement comme PS.
    before=$(grep -c '^copy=' "$MPG_FIXTURE_TRACE")
    bash ./backup.sh > "$fixture/$scenario/replay.log" 2>&1 || { cat "$fixture/$scenario/replay.log"; exit 1; }
    [ "$(grep -c '^copy=' "$MPG_FIXTURE_TRACE")" = "$before" ]
  else
    if [ "$code" -ne 1 ]; then cat "$fixture/$scenario/output.log"; exit 1; fi
    [ ! -e "$MPG_FIXTURE_LOCAL/$dump.assets.manifest" ]
    [ -e "$MPG_FIXTURE_LOCAL/monpetitgrenier-20261228-200000.sql.gz" ]
    [ ! -e "$MPG_FIXTURE_LOCAL/livrets/$asset" ]
  fi
  [ "$(cat "$MPG_FIXTURE_LOCAL/livrets/$old_asset")" = "$previous" ]
  [ "$(cat "$MPG_FIXTURE_LOCAL/livrets/historical.pdf")" = historical ]
  while IFS= read -r stage; do [ ! -e "$stage" ]; done < <(grep '^/tmp/mpg-backup-assets\.' "$MPG_FIXTURE_TRACE" || true)
  echo "OK $scenario"
done
echo 'PASS : backup.sh + scripts distants réels, 4 scénarios + rejeu.'
