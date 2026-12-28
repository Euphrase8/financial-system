#!/bin/sh
# Every five minutes from cron. Sends one message when something breaks and one when it is well again.
# ALERT_URL receives a POST with plain text, such as a topic of ntfy.
set -eu
: "${ALERT_URL:?}" "${SITE_ADDRESS:?}"
folder=${BACKUP_FOLDER:-/var/backups/finance}
state=${WATCH_STATE:-/var/tmp/finance-watch}
problems=
add() { problems="$problems$1
"; }

curl -fsS -m 10 -o /dev/null "https://$SITE_ADDRESS/" || add 'The site does not answer'
docker compose exec -T api wget -qO- http://127.0.0.1:8080/readyz > /dev/null 2>&1 || add 'The API or the database does not answer'
used=$(df -P "${WATCH_DISK:-/}" | awk 'NR==2 {sub("%", "", $5); print $5}')
[ "$used" -lt 80 ] || add 'The disk is more than 80% full'
[ -n "$(find "$folder/last-success" -mmin -1560 2> /dev/null)" ] || add 'No good backup in the last 26 hours'
errors=$(docker compose logs --since 5m api 2> /dev/null | grep -c '"level":"ERROR"' || true)
[ "$errors" -lt 5 ] || add 'The API reports many errors'

before=$(cat "$state" 2> /dev/null || true)
now=$(printf '%s' "$problems")
[ "$now" != "$before" ] || exit 0
curl -fsS -m 10 -o /dev/null --data-raw "${now:-All is well again}" "$ALERT_URL"
printf '%s' "$now" > "$state"
