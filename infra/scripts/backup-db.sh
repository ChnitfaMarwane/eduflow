#!/bin/sh
# Nightly encrypted PostgreSQL backup uploaded to SeaweedFS S3
set -eu

TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BACKUP_FILE="/tmp/eduflow-${TIMESTAMP}.sql.gz.enc"

echo "[${TIMESTAMP}] Starting encrypted PostgreSQL backup..."
pg_dump --format=plain --no-owner --no-acl \
  | gzip -9 \
  | openssl enc -aes-256-cbc -pbkdf2 -salt -pass env:BACKUP_ENCRYPTION_PASSPHRASE -out "${BACKUP_FILE}"

echo "[${TIMESTAMP}] Backup encrypted at ${BACKUP_FILE}. Uploading to ${S3_ENDPOINT}/${S3_BUCKET_BACKUPS}..."
# Requires awscli or s3cmd installed in custom backup image for production upload:
if command -v aws >/dev/null 2>&1; then
  AWS_ACCESS_KEY_ID="${S3_ACCESS_KEY}" AWS_SECRET_ACCESS_KEY="${S3_SECRET_KEY}" \
    aws --endpoint-url "${S3_ENDPOINT}" s3 cp "${BACKUP_FILE}" "s3://${S3_BUCKET_BACKUPS}/pg/eduflow-${TIMESTAMP}.sql.gz.enc"
  rm -f "${BACKUP_FILE}"
  echo "[${TIMESTAMP}] Upload complete and local temp file removed."
else
  echo "[${TIMESTAMP}] WARN: aws CLI not installed in base postgres image; keeping ${BACKUP_FILE} locally."
fi
