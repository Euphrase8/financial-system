#!/bin/sh
# Every night from cron, in the folder of compose.production.yml. Needs age and rclone.
# BACKUP_KEY is a public key of age. The private key never comes to this server.
# BACKUP_PLACE is a place of rclone somewhere else, such as store:finance.
set -eu
: "${BACKUP_KEY:?}" "${BACKUP_PLACE:?}"
umask 077
folder=${BACKUP_FOLDER:-/var/backups/finance}
name=finance-$(date -u +%Y%m%d-%H%M).dump.age
mkdir -p "$folder"
work=$(mktemp -d "$folder/.work.XXXXXX")
trap 'rm -rf "$work"' EXIT

# In two steps, because a pipe would hide a failed dump.
docker compose exec -T db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > "$work/dump"
docker compose exec -T db pg_restore --list < "$work/dump" > /dev/null
age -r "$BACKUP_KEY" -o "$work/$name" "$work/dump"
mv "$work/$name" "$folder/$name"
rclone copyto "$folder/$name" "$BACKUP_PLACE/$name"
rclone check "$folder" "$BACKUP_PLACE" --include "$name" --one-way

touch "$folder/last-success"
find "$folder" -name 'finance-*.dump.age' -mtime +"${BACKUP_DAYS:-30}" -delete
echo "kept $name"
