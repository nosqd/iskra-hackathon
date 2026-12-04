#!/bin/sh
set -eu

attempt=0
until mc alias set iskra http://minio:9000 "$MINIO_ROOT_USER" "$MINIO_ROOT_PASSWORD" >/dev/null 2>&1; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 30 ]; then
    echo "MinIO unavailable or rejected bootstrap credentials" >&2
    exit 1
  fi
  sleep 2
done

mc mb --ignore-existing iskra/product-images
mc anonymous set none iskra/product-images
policy="$(mktemp)"
trap 'rm -f "$policy"' EXIT
cat > "$policy" <<'JSON'
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
    "Resource": ["arn:aws:s3:::product-images/products/*"]
  }]
}
JSON
mc admin policy create iskra iskra-product-images "$policy"
mc admin user add iskra "$S3_ACCESS_KEY_ID" "$S3_SECRET_ACCESS_KEY"
mc admin policy attach iskra iskra-product-images --user "$S3_ACCESS_KEY_ID"
