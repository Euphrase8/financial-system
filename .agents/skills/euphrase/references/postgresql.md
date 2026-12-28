# PostgreSQL

## When
New tables, new queries or slow queries.

## Rules
- The database protects integrity: `NOT NULL`, foreign keys, `UNIQUE`, `CHECK`. Application
  checks only improve messages.
- `uuid` or `bigint identity` keys, `timestamptz` for moments, `date` for days, `numeric`
  for money, `text` with a check instead of arbitrary `varchar(n)`.
- Business numbers are unique per tenant: `UNIQUE (organization_id, invoice_number)`.
- Tenant tables carry `organization_id NOT NULL`, first in the indexes that serve tenant queries.
- Index for real queries: equality columns, then range or sort. PostgreSQL does not index
  foreign keys automatically.
- Every index slows writes. Remove unused and duplicate ones.
- Use SQL for totals and grouping, not loops in Go.

## Workflow
1. List entities, relationships, rules and the main queries.
2. Normalize; denormalize only with a measured reason and an owner for the copy.
3. Write constraints and indexes in a migration.
4. For a slow query, run `EXPLAIN (ANALYZE, BUFFERS)` on realistic data. Look for wrong row
   estimates, large filters and repeated loops.
5. Change one thing, measure again, record both results.

## Concurrency
- Keep transactions short, with no network calls inside.
- Use atomic updates (`SET qty = qty - $1 WHERE qty >= $1`) or `SELECT ... FOR UPDATE`.
- Lock rows in a fixed order. Retry serialization failures and deadlocks.

## Output
Migration, queries and evidence for performance claims.

## Checklist
- [ ] No N+1, no unbounded `SELECT`, no `SELECT *` in hot paths
- [ ] Pool size times instances stays below `max_connections`
- [ ] `statement_timeout` is set for the application role

## Avoid
- `ILIKE '%x%'` on large tables without a trigram index
- JSON columns for data that is filtered or joined
