# Database migrations

## When
Any schema change or data backfill.

## Rules
- Numbered pair: `000012_add_invoice_status.up.sql` and `.down.sql`. Fetch first and
  check the number is not taken.
- Never edit a migration that has run anywhere else. Add another.
- If a down cannot restore data, say so in the file and rely on a backup.
- Destructive production changes need explicit approval, a verified backup and a recovery step.
- Migrations run as one controlled deploy step, not from every application instance.

## Safe patterns
| Change | Approach |
| --- | --- |
| Add required column | Add nullable or with constant default, backfill, then `SET NOT NULL` |
| Rename or change type | Add new, write both, backfill, switch reads, drop later |
| Large index | `CREATE INDEX CONCURRENTLY`, outside a transaction |
| Foreign key or check | Add `NOT VALID`, then `VALIDATE CONSTRAINT` |
| Large backfill | Small batches with a resumable key |
| Drop column | Release code that ignores it first |

Set `lock_timeout` so a blocked migration fails rather than blocking the application.

## Workflow
1. Write up and down.
2. Run up, down, up on an empty database and on realistic data.
3. Confirm the current release works with the new schema during rollout.
4. Estimate lock time for large tables.
5. Back up, migrate, verify row counts and key queries.

## Output
Tested migration pair and a release note when order matters.

## Checklist
- [ ] Old and new application versions both work mid-deploy
- [ ] CI applies all migrations from zero

## Avoid
- `AutoMigrate` in any shared environment
- Mixing schema change and a heavy backfill in one file
