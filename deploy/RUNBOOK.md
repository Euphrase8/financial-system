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
- Back up: `docker compose exec -T db sh -c 'pg_dump -Fc -U "$POSTGRES_USER" "$POSTGRES_DB"' > app.dump`
- Encrypt it, copy it off the server, and alert when it is missing.
- Rehearse monthly into a new empty database: `pg_restore --exit-on-error --no-owner -d restore_test app.dump`,
  then compare row counts and sign in against it.

## Incidents
| Sign | First check |
| --- | --- |
| 502 from proxy | API container health and logs |
| `/readyz` fails | Database health, connections, disk |
| Slow requests | Active queries in `pg_stat_activity` |
| Suspected leak | Rotate the credential, then investigate |
