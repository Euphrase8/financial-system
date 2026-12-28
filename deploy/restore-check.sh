#!/bin/sh
# Every month, on a computer that has the private key: proves that a backup can be used.
# usage: restore-check.sh backup.dump[.age] [private-key-file]
# Uses PGHOST, PGPORT, PGUSER and PGPASSWORD. Makes a new database, fills it, prints totals, removes it.
# Compare the totals with those of the server at the time of the backup: psql -f totals.sql
set -eu
file=${1:?name the backup}
here=$(cd "$(dirname "$0")" && pwd)
database=restore_check_$(date -u +%Y%m%d%H%M%S)
work=$(mktemp -d)
made=
finish() {
  rm -rf "$work"
  if [ -n "$made" ]; then dropdb --if-exists "$database"; fi
}
trap finish EXIT
case $file in
  *.age) age -d -i "${2:?name the private key}" -o "$work/dump" "$file" ;;
  *) cp "$file" "$work/dump" ;;
esac
createdb "$database"
made=yes
pg_restore --exit-on-error --no-owner --no-privileges -d "$database" "$work/dump"
psql -X -v ON_ERROR_STOP=1 -At -F ': ' -f "$here/totals.sql" "$database"
