# Multi-tenant security

## When
More than one organization uses the system, now or by plan.

## Rules
- The tenant comes from the verified session and membership. Never from a body, query or plain header.
- Every tenant table has `organization_id NOT NULL`. Use composite foreign keys
  `(organization_id, id)` where a cross-tenant reference would be harmful.
- Repositories require the tenant as an argument; there is no unscoped variant in request code.
- Add PostgreSQL row-level security as a second wall for sensitive systems. The app role must
  not own the tables or have `BYPASSRLS`, and the tenant is set with `SET LOCAL` in the transaction.
- Support access to a tenant is separate, time-limited, justified and audited.

## Workflow
1. Map every place data lives: tables, files, cache, search, jobs, logs, exports, webhooks.
2. Put the tenant in each key, path and job payload.
3. Seed two tenants in tests. For every endpoint, use tenant A's session with tenant B's IDs and expect 404.
4. Cover list, search, export, report, aggregate, upload and background jobs.
5. Plan tenant export, suspension and deletion.

## Output
Isolation map and a cross-tenant test suite that runs in CI.

## Checklist
- [ ] Unique constraints are per tenant
- [ ] Cache keys and file paths include the tenant
- [ ] Switching organization clears client caches

## Avoid
- Relying on each developer to remember a `WHERE`
- Hard-to-guess IDs as the only protection
