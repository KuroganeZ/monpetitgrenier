#!/usr/bin/env bash
# Fonctions locales macOS (bash 3.2). Aucun accès direct SCP aux originaux.
asset_pattern='^([a-z0-9_-]{1,128}\.pdf|guide-[a-f0-9]{64}\.webp)$'
remote_stage_pattern='^/tmp/mpg-backup-assets\.[A-Za-z0-9]{8}$'

backup_error() { printf '\033[31mECHEC : %s\033[0m\n' "$*" >&2; return 1; }

file_sha() {
  if command -v shasum >/dev/null 2>&1; then
    shasum -a 256 "$1" | awk '{print $1}'
  else
    sha256sum "$1" | awk '{print $1}'
  fi
}

verify_file() {
  local file=$1 bytes=$2 hash=$3 actual_bytes actual_hash
  [ -f "$file" ] && [ ! -L "$file" ] || { backup_error "fichier privé non régulier : $(basename "$file")"; return 1; }
  actual_bytes=$(wc -c < "$file" | tr -d '[:space:]') || return 1
  actual_hash=$(file_sha "$file") || return 1
  if [ "$actual_bytes" != "$bytes" ] || [ "$actual_hash" != "$hash" ]; then
    backup_error "empreinte différente, aucun remplacement : $(basename "$file")"
    return 1
  fi
}

parse_backup_manifest() {
  local line count='' end=0 dump_count=0 file_count=0 name bytes hash
  local record_count=0
  : > "$manifest_file" || return 1
  while IFS= read -r line; do
    case "$line" in
      ASSET-COUNT=*)
        [[ -z "$count" && "$line" =~ ^ASSET-COUNT=([0-9]+)$ ]] || return 1
        count=${BASH_REMATCH[1]} ;;
      ASSET-END=*)
        [ "$line" = 'ASSET-END=1' ] && [ "$end" -eq 0 ] || return 1
        end=1 ;;
      DUMP=*)
        [[ "$dump_count" -eq 0 && "$line" =~ ^DUMP=([1-9][0-9]*):([a-f0-9]{64})$ ]] || return 1
        dump_bytes=${BASH_REMATCH[1]}; dump_sha=${BASH_REMATCH[2]}; dump_count=1 ;;
      FICHIER=*)
        [[ "$file_count" -eq 0 && "$line" =~ ^FICHIER=(/[A-Za-z0-9._/-]+/monpetitgrenier-[0-9]{8}-[0-9]{6}\.sql\.gz)$ ]] || return 1
        file=${BASH_REMATCH[1]}
        [[ ! "$file" =~ (^|/)\.\.?(/|$) ]] || return 1
        file_count=1 ;;
      ASSET=*)
        [[ "$line" =~ ^ASSET=([^:]+):([1-9][0-9]*):([a-f0-9]{64})$ ]] || return 1
        name=${BASH_REMATCH[1]}; bytes=${BASH_REMATCH[2]}; hash=${BASH_REMATCH[3]}
        [[ "$name" =~ $asset_pattern && ! "$name" =~ ^(con|prn|aux|nul|com[1-9]|lpt[1-9])\.pdf$ ]] || return 1
        if [[ "$name" == *.webp ]] && { [ "${#bytes}" -gt 7 ] || [ "$bytes" -gt 8388608 ]; }; then return 1; fi
        printf '%s\t%s\t%s\n' "$name" "$bytes" "$hash" >> "$manifest_file" || return 1
        record_count=$((record_count + 1)) ;;
    esac
  done < "$log"
  [ "$count" = "$record_count" ] && [ "$end" -eq 1 ] && [ "$dump_count" -eq 1 ] && [ "$file_count" -eq 1 ] || return 1
  # Détecter les doublons, même si les SHA diffèrent.
  [ "$(cut -f1 "$manifest_file" | sort | uniq -d | wc -l | tr -d '[:space:]')" = '0' ] || return 1
  remote_dump=$file
}

publish_file() {
  local source=$1 destination=$2 bytes=$3 sha=$4
  verify_file "$source" "$bytes" "$sha" || return 1
  # Le hardlink est atomique sur le même volume et ne remplace rien.
  if [ ! -e "$destination" ] && [ ! -L "$destination" ] && ln "$source" "$destination"; then
    verify_file "$destination" "$bytes" "$sha"
  else
    verify_file "$destination" "$bytes" "$sha"
  fi
}

copy_verified() (
  local remote=$1 dir=$2 name=$3 bytes=$4 sha=$5 stage
  if [ -e "$dir/$name" ] || [ -L "$dir/$name" ]; then
    verify_file "$dir/$name" "$bytes" "$sha"
    exit $?
  fi
  stage=$(mktemp -d "$dir/.mpg-copy.XXXXXXXX") || exit 1
  # Destination explicite, un seul fichier, aucun rm récursif.
  trap 'rm -f -- "$stage/$name"; rmdir -- "$stage"' EXIT
  scp -O -q -P "$NAS_PORT" "$NAS_HOST:$remote" "$stage/$name" || exit 1
  publish_file "$stage/$name" "$dir/$name" "$bytes" "$sha" || exit 1
)

copy_private_batch() (
  local names=() record name bytes sha payload output ssh_status stage cleanup_args='' failed=0
  for record in "$@"; do
    IFS=$'\t' read -r name bytes sha <<< "$record"
    names+=("$name")
  done
  payload=$( { printf "ASSET_SOURCE_B64='%s'\nASSET_NAMES='%s'\n" "$source_b64" "${names[*]}"; cat ops/backup-assets-export.sh; } | base64 | tr -d '\n') || exit 1
  output=$(ssh -p "$NAS_PORT" -o ConnectTimeout=10 "$NAS_HOST" "echo $payload | base64 -d | bash" 2>/dev/null)
  ssh_status=$?
  stage=$(printf '%s\n' "$output" | sed -n 's/^STAGE=//p')
  [[ "$stage" =~ $remote_stage_pattern ]] || { backup_error 'export privé refusé ou chemin invalide'; exit 1; }
  for name in "${names[@]}"; do cleanup_args="$cleanup_args '$stage/$name'"; done
  if [ "$ssh_status" -ne 0 ]; then
    failed=1
  else
    for record in "$@"; do
      IFS=$'\t' read -r name bytes sha <<< "$record"
      if ! copy_verified "$stage/$name" "$books_dir" "$name" "$bytes" "$sha"; then failed=1; break; fi
    done
  fi
  if ! ssh -p "$NAS_PORT" -o ConnectTimeout=10 "$NAS_HOST" "rm -f -- $cleanup_args && rmdir -- '$stage'" >/dev/null 2>&1; then
    backup_error 'nettoyage distant du dossier privé impossible'
    failed=1
  fi
  exit "$failed"
)

copy_private_assets() {
  local name bytes sha copied=0 batch_count=0 batch=()
  while IFS=$'\t' read -r name bytes sha; do
    if [ -e "$books_dir/$name" ] || [ -L "$books_dir/$name" ]; then
      verify_file "$books_dir/$name" "$bytes" "$sha" || return 1
    else
      batch+=("$name"$'\t'"$bytes"$'\t'"$sha")
      copied=$((copied+1))
      batch_count=$((batch_count+1))
      if [ "$batch_count" -eq 24 ]; then
        copy_private_batch "${batch[@]}" || return 1
        batch=()
        batch_count=0
      fi
    fi
  done < "$manifest_file"
  if [ "$batch_count" -gt 0 ]; then copy_private_batch "${batch[@]}" || return 1; fi
  while IFS=$'\t' read -r name bytes sha; do
    verify_file "$books_dir/$name" "$bytes" "$sha" || return 1
  done < "$manifest_file"
  printf '   OK  %s nouveau(x), %s vérifiés : %s\n' "$copied" "$(wc -l < "$manifest_file" | tr -d '[:space:]')" "$books_dir"
}

write_manifest_receipt() (
  local stage name bytes sha
  name="$(basename "$remote_dump").assets.manifest"
  stage=$(mktemp -d "$LOCAL_DIR/.mpg-copy.XXXXXXXX") || exit 1
  trap 'rm -f -- "$stage/$name"; rmdir -- "$stage"' EXIT
  {
    printf 'DUMP=%s:%s\n' "$dump_bytes" "$dump_sha"
    awk -F '\t' '{printf "ASSET=%s:%s:%s\n",$1,$2,$3}' "$manifest_file"
  } > "$stage/$name" || exit 1
  bytes=$(wc -c < "$stage/$name" | tr -d '[:space:]') || exit 1
  sha=$(file_sha "$stage/$name") || exit 1
  publish_file "$stage/$name" "$LOCAL_DIR/$name" "$bytes" "$sha"
)
