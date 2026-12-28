# DevOps and deployment

## When
Creating environments, releasing, or improving operations.

## Rules
- Production changes need authorization for that release.
- Development, staging and production use separate data, credentials and configuration.
- Containers: multi-stage, pinned base, non-root, health check, no secrets inside.
- Only the TLS proxy is public. PostgreSQL and internal services are never exposed.
- Docker Compose with restart policies, or systemd, manages production processes. Never Air or `npm run dev`.
- Backups are encrypted, stored off the server, monitored and restored on a schedule.

## Workflow
1. Start from `templates/deployment/` and fill in `RUNBOOK.md`.
2. Agree recovery targets: how much data may be lost, how long recovery may take.
3. Release: confirm backup, apply compatible migration, start new version, check
   `/readyz`, switch traffic, watch errors and latency.
4. Roll back to the previous image on failure. Never improvise a down migration on production data.
5. Monitor availability, latency, errors, disk, memory, database connections, certificate
   expiry and backup age. Send alerts to a person.

## Output
Reproducible deployment, runbook and a tested rollback.

## Checklist
- [ ] A new server can be built from the repository and secret store
- [ ] Logs are structured, rotated and free of secrets
- [ ] Firewall allows only 80, 443 and restricted SSH
- [ ] Last restore test date is known

## Avoid
- `latest` tags in production
- Cleanup commands that can remove volumes
