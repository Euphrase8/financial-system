# Go engineering

## When
Any Go change.

## Rules
- `context.Context` is the first parameter of anything that does I/O, and it is passed on.
- Wrap errors with context: `fmt.Errorf("load invoice %s: %w", id, err)`. Compare with
  `errors.Is` and `errors.As`. Log once, at the edge.
- Accept small interfaces defined by the consumer; return concrete types.
- No package-level mutable state. Pass dependencies through constructors.
- Every goroutine has an owner, a way to stop and a bounded number. Use `errgroup` with a limit.
- Set server read, write and idle timeouts, and a timeout on every outbound client.
- Configuration is loaded and validated once at startup. Missing required values stop the process.
- Log with `log/slog`, structured, with the request ID.

## GORM
- Always `db.WithContext(ctx)`. No `AutoMigrate`; SQL migrations own the schema.
- GORM models stay inside their module. Responses use DTOs.
- Load relations with `Preload` or a join on purpose; check the query count.
- `Updates` with a struct skips zero values. Use a map or `Select` when clearing fields.
- Check `RowsAffected` on scoped updates and deletes.
- Never pass user text as an inline condition, `Order` or column name. Use `?` and allowlists.
- Reports and complex aggregation use reviewed raw SQL with parameters.
- Translate `gorm.ErrRecordNotFound` to a domain error in the repository.

## Workflow
1. Start from `templates/backend/` for a new service, or copy the nearest module.
2. Write the domain types and service rules, with table-driven tests.
3. Add the repository, then the handler and route with its permission.
4. Run `gofmt`, `go vet ./...`, `go test -race ./...`, `govulncheck ./...` and build.

## Output
A module that builds, passes the race detector and shuts down cleanly.

## Checklist
- [ ] No ignored errors, and bodies and rows are closed
- [ ] SIGTERM drains requests, then closes workers and the pool
- [ ] `/healthz` checks the process; `/readyz` checks dependencies

## Avoid
- Panics for expected failures
- Interfaces with one implementation and no test need
- Air as a production process manager
