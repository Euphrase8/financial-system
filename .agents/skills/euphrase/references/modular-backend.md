# Modular backend

## When
Creating a module, or untangling responsibilities.

## Structure
```
backend/
  cmd/api/main.go            wiring only
  internal/platform/         config, database, middleware, response, pagination
  internal/modules/<domain>/
    model.go  dto.go  repository.go  service.go  handler.go  service_test.go
  migrations/
```

## Rules
- Dependencies flow handler, service, repository. Never backwards.
- Handlers translate HTTP only: bind, call, respond. Services hold rules, permissions on
  records and transactions. Repositories hold queries.
- A module owns its tables. Others use its service through a small interface, not its tables.
- `platform` never imports `modules`.
- A simple lookup module may drop layers it does not need.
- Work that must follow a commit (email, webhook) goes through an outbox table.

## Workflow
1. Name the module after the business domain and list its data and operations.
2. Check that no existing module, wired or not, already does this.
3. Write the files and register routes in `main.go` with their permissions.
4. Test service rules and one request through the real router and database.

## Output
A module with one public surface and its own tests.

## Checklist
- [ ] No circular imports and no query in a handler
- [ ] Multi-table writes share one transaction
- [ ] Nothing is left unwired

## Avoid
- Global `models`, `services` and `controllers` folders
- A `shared` package that becomes a second application
