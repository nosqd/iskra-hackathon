#!/usr/bin/env bash
set -euo pipefail

domain_pattern='^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z0-9]([a-z0-9-]*[a-z0-9])?$'
if [[ $# != 2 || ! $1 =~ $domain_pattern || ! $2 =~ $domain_pattern || $1 == "$2" ]]; then
  printf 'Usage: %s APP_DOMAIN S3_DOMAIN\n' "$0" >&2
  exit 1
fi

cd -- "$(dirname -- "$0")"
umask 077
exec 9<.
flock -x 9

staged=$(mktemp .env.XXXXXX)
trap 'rm -f -- "$staged"' EXIT
if [[ -f .env ]]; then
  cat .env > "$staged"
  if [[ -s $staged && $(tail -c 1 "$staged" | wc -l) == 0 ]]; then
    printf '\n' >> "$staged"
  fi
fi

set_default() {
  local key=$1
  if grep -Eq "^[[:space:]]*(export[[:space:]]+)?${key}[[:space:]]*(=|:|$)" "$staged"; then
    return
  fi
  shift
  local value
  value=$("$@")
  printf '%s=%s\n' "$key" "$value" >> "$staged"
}

set_default APP_URL printf '%s' "https://$1"
set_default S3_UPLOAD_ORIGIN printf '%s' "https://$2"
set_default S3_BUCKET printf '%s' product-images
set_default MONGO_DB printf '%s' iskra
set_default JWT_SECRET openssl rand -hex 32
set_default ISKRA_SETUP_SECRET openssl rand -hex 32
set_default MONGO_ROOT_USER openssl rand -hex 12
set_default MONGO_ROOT_PASSWORD openssl rand -hex 32
set_default MONGO_USER openssl rand -hex 12
set_default MONGO_PASSWORD openssl rand -hex 32
set_default MONGO_REPLICA_KEY openssl rand -hex 48
set_default MINIO_ROOT_USER openssl rand -hex 12
set_default MINIO_ROOT_PASSWORD openssl rand -hex 32
set_default S3_ACCESS_KEY_ID openssl rand -hex 10
set_default S3_SECRET_ACCESS_KEY openssl rand -hex 20

if [[ -f .env ]] && cmp -s .env "$staged"; then
  chmod 600 .env
else
  mv -f -- "$staged" .env
fi
printf '.env is ready. Existing settings were kept.\n'
