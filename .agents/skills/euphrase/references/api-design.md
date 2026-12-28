# API design

## When
Any new or changed endpoint.

## Contract
```
GET    /api/v1/customers?page=1&limit=20&sort=-created_at&q=...
200    {"data": [...], "total": 132, "page": 1, "limit": 20}
201    {"data": {...}}
4xx    {"error": {"code": "validation_error", "message": "Check the highlighted fields",
         "fields": {"email": "Enter a valid email"}, "request_id": "..."}}
```
An existing project keeps its own envelope.

## Rules
- Plural resources. Real commands may be sub-resources: `POST /invoices/{id}/approve`.
- 200 read, 201 created, 204 no body, 400 malformed, 401 not signed in, 403 not allowed,
  404 missing or out of scope, 409 conflict, 422 invalid fields, 429 limited, 500 unexpected.
- Cap `limit` at 100. Use cursor pagination for large or fast-changing sets.
- Times are RFC 3339 in UTC; dates are `YYYY-MM-DD`; money carries its currency and is never a float.
- Creation of payments, orders and messages accepts `Idempotency-Key`.
- Concurrent edits use a version or `updated_at` check and return 409.
- Adding fields is safe. Removing or changing meaning needs a new version or a migration window.

## Workflow
1. Find similar endpoints and match them.
2. Write request and response types, permission, scope and error cases first.
3. Update OpenAPI. Generate TypeScript types where the project does.
4. Implement, then test success, invalid, unauthenticated, forbidden, other tenant and not found.

## Output
Endpoint, updated contract, typed client function and tests.

## Checklist
- [ ] The frontend type comes from the verified contract, not a guess
- [ ] No internal error text, SQL or stack reaches the client
- [ ] Sort and filter names are allowlisted

## Avoid
- 200 with an error inside
- Returning database models directly
