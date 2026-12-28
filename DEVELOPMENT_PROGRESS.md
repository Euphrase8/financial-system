# Development progress

**Phase:** Module 02 is built and tested. Its gate waits for the owner.
**Next task:** The owner enters real balances and one real week, and compares every account with its bank or phone. Module 03 starts after that.

## Completed
- Project structure, design tokens and interface components from the `euphrase` templates
- Install screen, app manifest, icons and offline opening
- Database schema for modules 01 to 09, up and down
- Prediction engine (`backend/internal/modules/forecast/engine.go`), without its API
- Module 01: sign-up, sign-in, sessions, profile, money settings, password, export, delete account, theme, frame
- Module 02: accounts, categories, entries, transfers with fees, corrections, balance checks, first-run setup, Activity, account statements

## Pending
- The owner's week in Module 02, then modules 03 to 11

## Decisions
- `internal/app` connects modules to HTTP, and `internal/apptest` drives the whole API in tests.
- Attempts are counted in the memory of the one API process. More than one process needs a shared store.
- An opening balance is dated at the start of its day. The Add form warns when an entry is from before it.
- `/` opens Accounts until Home exists in Module 06.
- Sign-in and install screens show the 500 shilling coin, both sides, over banknote line work (`CoinScene`, `Guilloche`). The coin faces are our own drawings of the Bank of Tanzania design; ask the Bank about using currency images before customers see them. All fields share one look in `field-look.ts`.
- The theme follows the device until the person chooses. Sign-in, install and setup have a theme button; inside the app it is in Settings.
- Sign-up signs the person in at once. Email verification comes in Module 11.
- Sign-up says when an email is already used, because there is no email to say it privately yet.

## Known issues
- The install screen was checked in desktop Chrome imitating phones. Try it on a real iPhone and a real Android phone.
- The Docker files were not run here, because Docker is not installed. Development uses the installed PostgreSQL.
- `go test -race` needs a C compiler. This computer has none installed; the runs below used a temporary one.

## Verification

| Check | Command | Result | Date |
| --- | --- | --- | --- |
| Schema up, down, up on PostgreSQL 19 | `migrate` | passed | 2026-12-28 |
| Money rules in SQL | `ledger_rules.sql` | passed | 2026-12-28 |
| API format, vet, tests with race detector | see `AGENTS.md` | passed | 2026-12-28 |
| Known vulnerabilities | `govulncheck ./...`, `npm ci` audit | none | 2026-12-28 |
| Web types, lint, 103 tests, build | see `AGENTS.md` | passed | 2026-12-28 |
| Setup, expense in 3 taps, transfer preview, correction, balance check, statement | browser, 390x844 and 1366x820, light and dark | passed | 2026-12-28 |
| New sign-in design: sign in, focused field, forms, install screen | browser, 360x640, 390x844 and 1366x820 | passed | 2026-12-28 |
| Sign up, set daily limit, reload | browser, 390x844 and 1366x820, light and dark | passed | 2026-12-28 |
