# Project instructions

Uses the `euphrase` engineering system. Rules here win where they differ.

- What this is: a personal money system. It tracks every account and answers "if I buy this today, what is left on a chosen date?". One owner first, then customers.
- Read first: `PROJECT_PROFILE.md`, `DEVELOPMENT_PROGRESS.md`, `docs/00-overview.md`, then the one module file you are building.

## How to work
1. Build one module at a time, in the order of `docs/00-overview.md`. Do not start the next while a gate box in the current one is unticked.
2. Inside a module: migration, Go service with tests, HTTP handler with tests, screen, browser check at 390px and 1366px.
3. Run every command in the table below. Tick the gate only for what you ran and saw pass.
4. Update `DEVELOPMENT_PROGRESS.md`, make one local commit, tell the owner how to try it, then continue with the next module.
5. Never push, deploy or delete data without the owner's yes.

## Commands
| Task | Directory | Command |
| --- | --- | --- |
| Start the database | root | `docker compose up -d db` |
| Migrate | `backend/` | `migrate -path migrations -database "$DATABASE_URL" up` |
| Test the money rules in SQL | `backend/` | `psql "$TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f migrations/tests/ledger_rules.sql` |
| Run API | `backend/` | `air` |
| Test API | `backend/` | `gofmt -l . && go vet ./... && go test -race -tags integration ./...` |
| Run web | `frontend/` | `npm run dev` |
| Test in a browser | `frontend/` | `npm run test:e2e` (uses the installed Edge and the test database) |
| Check web | `frontend/` | `npm run typecheck && npm run lint && npm test && npm run build` |

## Money rules, never broken
- Money is a whole number of minor units (`bigint`, `int64`), never a float. 15,000 TZS is `1500000`. This replaces the `numeric` default of the skill.
- Every movement is one transaction whose lines add up to zero. A transfer is not an expense; its fee is.
- Balances are always summed from lines. No table stores a balance.
- Nothing is edited or deleted. A correction voids the old entry with a reversal and records a new one, in one database transaction.
- Every write carries a `client_id` made on the device, so sending it twice records it once.
- Never ask for, store or log a bank PIN, mobile money PIN or one-time code.

## Data access
- User queries run inside `database.InUserTx`: it starts a transaction, runs `SET LOCAL ROLE finance_app` and `set_config('app.user_id', id, true)`. Row-level security then hides everyone else's rows.
- Only `identity` may query outside it, for sign-up, sign-in and sessions. A new table of `identity` needs a grant and a policy for `finance_identity`; the tests run with that role.
- Writes first take `pg_advisory_xact_lock(hashtextextended(user_id, 0))`, so two devices cannot spend the same set-aside money.

## Facts and traps
- Days are calendar days in the user's time zone (default Africa/Dar_es_Salaam). `occurred_at` is a moment.
- New TZS amounts in the interface have no decimals, but SMS and statements can contain cents.
- `beforeinstallprompt` fires once and early. `listenForInstall()` must stay before React renders.
- The service worker must never store `/api` answers.
