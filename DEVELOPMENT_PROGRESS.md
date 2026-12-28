# Development progress

**Phase:** Module 01 finished. Module 02 is next.
**Next task:** Module 02, first step in `docs/modules/02-ledger.md`.

## Completed
- Project structure, design tokens and interface components from the `euphrase` templates
- Install screen, app manifest, icons and offline opening
- Database schema for modules 01 to 09, up and down
- Prediction engine (`backend/internal/modules/forecast/engine.go`), without its API
- Module 01: sign-up, sign-in, sessions, profile, money settings, password, export, delete account, theme, frame

## Pending
- Modules 02 to 11

## Decisions
- `internal/app` connects modules to HTTP, and `internal/apptest` drives the whole API in tests.
- Attempts are counted in the memory of the one API process. More than one process needs a shared store.
- Sign-up signs the person in at once. Email verification comes in Module 11.
- Sign-up says when an email is already used, because there is no email to say it privately yet.

## Known issues
- The install screen was checked in desktop Chrome imitating phones. Try it on a real iPhone and a real Android phone.
- `go test -race` needs a C compiler. This computer has none installed; the runs below used a temporary one.

## Verification

| Check | Command | Result | Date |
| --- | --- | --- | --- |
| Schema up, down, up on PostgreSQL 19 | `migrate` | passed | 2026-12-28 |
| Money rules in SQL | `ledger_rules.sql` | passed | 2026-12-28 |
| API format, vet, tests with race detector | see `AGENTS.md` | passed | 2026-12-28 |
| Known vulnerabilities | `govulncheck ./...`, `npm ci` audit | none | 2026-12-28 |
| Web types, lint, 86 tests, build | see `AGENTS.md` | passed | 2026-12-28 |
| Sign up, set daily limit, reload | browser, 390x844 and 1366x820, light and dark | passed | 2026-12-28 |
