#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "$0")"
docker compose up -d minio
docker compose run --rm -T --no-deps --entrypoint /bin/sh minio-client -eu -c '
  if [ "$MINIO_ROOT_USER" = "$S3_ACCESS_KEY_ID" ]; then
    printf "MinIO root and API must use separate users.\n" >&2
    exit 1
  fi
  case "$S3_BUCKET" in
    ""|*[!a-z0-9.-]*) printf "Invalid S3 bucket name.\n" >&2; exit 1 ;;
  esac

  attempts=0
  until timeout 5 mc alias set admin http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null 2>&1 &&
        timeout 5 mc admin info admin >/dev/null 2>&1; do
    attempts=$((attempts + 1))
    if [ "$attempts" -ge 20 ]; then
      printf "MinIO did not become ready with the configured root credentials.\n" >&2
      exit 1
    fi
    sleep 2
  done

  bucket="admin/$S3_BUCKET"
  policy="iskra-product-images-$S3_BUCKET"
  mc mb --ignore-existing "$bucket"
  mc anonymous set none "$bucket"

  policy_file=$(mktemp)
  printf "{\"Version\":\"2012-10-17\",\"Statement\":[{\"Effect\":\"Allow\",\"Action\":[\"s3:GetObject\",\"s3:PutObject\",\"s3:DeleteObject\"],\"Resource\":[\"arn:aws:s3:::%s/products/*\"]}]}\n" "$S3_BUCKET" > "$policy_file"
  mc admin policy create admin "$policy" "$policy_file"
  mc admin user add admin "$S3_ACCESS_KEY_ID" "$S3_SECRET_ACCESS_KEY" >/dev/null
  mc admin policy attach admin "$policy" --user "$S3_ACCESS_KEY_ID" >/dev/null

  mc alias set app http://minio:9000 "$S3_ACCESS_KEY_ID" "$S3_SECRET_ACCESS_KEY" >/dev/null
  probe="app/$S3_BUCKET/products/.probe-${policy_file##*/}"
  trap '\''mc rm "$probe" >/dev/null 2>&1 || true'\'' EXIT
  printf "iskra-storage-probe" | mc --quiet pipe "$probe" >/dev/null
  test "$(mc cat "$probe")" = "iskra-storage-probe"
  mc rm "$probe" >/dev/null
  trap - EXIT
  printf "Private bucket ready. API credentials passed PUT, GET and DELETE.\n"
'
