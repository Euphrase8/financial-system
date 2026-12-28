<img src="../docs/logo.svg" width="48" alt="">

# Runbook

No credentials here. Say where each is stored.

| Item | Value |
| --- | --- |
| Production and staging address | |
| Host alias and owner | |
| Secret location | |
| Monitoring and alert recipient | |
| Acceptable data loss and downtime | |
| Last tested restore | |

## First time
1. A server with an encrypted disk, only ports 22, 80 and 443 open, SSH with keys only, and automatic security updates.
2. Point the domain at it. Caddy gets the certificate by itself.
3. Copy `compose.production.yml`, `roles.sql`, `totals.sql`, `backup.sh`, `watch.sh` and `backend/migrations`. Write `.env` (mode 600) with
   the owner's database password, a different one for `finance_api`, `SECRET_KEY` and the mail settings. Keep copies in a password manager:
   without `SECRET_KEY` two-step sign-in cannot be used after a restore.
4. `docker compose up -d db`, then `docker compose run --rm migrate`, then `roles.sql` as its first lines say.
5. `docker compose up -d`. Sign up, confirm the email, reset the password, then delete that account.
6. Cron: `backup.sh` every night, `watch.sh` every five minutes. Stop the API once and see that the alert arrives.

## Release
1. CI passed on the commit, and the release is authorized.
2. Confirm today's backup exists and its size is normal.
3. Record the current image tags.
4. Run migrations: `docker compose run --rm migrate`
5. Set new image tags and run `docker compose up -d`.
6. Check `/readyz` inside the network, sign in, run one critical journey, watch errors for 15 minutes.

## Roll back
1. Restore the recorded image tags and run `docker compose up -d`.
2. Leave compatible migrations in place. Restore data only by decision of the owner.
3. Record cause and follow-up.

## Back up and restore
- `backup.sh` dumps, checks, encrypts with a public key and copies to another place. The private key stays off the server.
- `restore-check.sh` every month on another computer: fills a new database and prints the totals of `totals.sql`. Compare
  them with the server and write the date in the table above.

## Incidents
| Sign | First check |
| --- | --- |
| 502 from proxy | API container health and logs |
| `/readyz` fails | Database health, connections, disk |
| Slow requests | Active queries in `pg_stat_activity` |
| Suspected leak | Rotate the credential, then investigate |
