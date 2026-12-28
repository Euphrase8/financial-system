<img src="logo.svg" width="48" alt="">

# Overview

## Build order
| # | Module | You can do this when it is finished | Depends on |
| --- | --- | --- | --- |
| 00 | Foundation | Install the app on a phone (done) | |
| 01 | [Identity](modules/01-identity.md) | Sign up, sign in, set currency, daily limit and emergency minimum | 00 |
| 02 | [Ledger](modules/02-ledger.md) | Record income, expenses and transfers in every account | 01 |
| 03 | [Planning](modules/03-planning.md) | Set salary, monthly purchases and daily use | 02 |
| 04 | [Wealth](modules/04-wealth.md) | Akiba, investments, debts, automatic distribution | 03 |
| 05 | [Forecast](modules/05-forecast.md) | Ask "Can I buy this?" | 04 |
| 06 | [Dashboard](modules/06-dashboard.md) | See everything on one Home page | 05 |
| 07 | [Statements](modules/07-statements.md) | Export PDF, Excel and CSV | 04 |
| 08 | [SMS](modules/08-sms.md) | Paste or share a bank or mobile money message | 04 |
| 09 | [Import and receipts](modules/09-import-receipts.md) | Upload a statement, photograph a receipt | 08 |
| 10 | [Offline](modules/10-offline.md) | Record without a connection | 02 |
| 11 | [Ready to sell](modules/11-release.md) | Put it online and accept other people | all |

Use it yourself from the end of Module 02. Real daily entries find problems earlier than tests do.

## How the parts connect
```
Phone or laptop (React, installed)
   |  HTTPS, session cookie
Caddy  ->  static files
   |  /api/v1
Go API:  handler -> service -> repository
   |  one database transaction per request, as role finance_app, for one user
PostgreSQL: row-level security, balanced-transaction trigger
```

## Rules between modules
- A module owns its tables. Others call its service, never its tables.
- `ledger.Service.Post(ctx, tx, userID, entry)` is the only code that writes transactions. Planning, wealth and capture call it inside their own transaction.
- Extra work that belongs to an entry (settling a bill, distributing income, closing an SMS) registers as `ledger.OnPosted` and `ledger.OnVoided`. Both run in the same database transaction, so either everything is saved or nothing is.
- `dashboard` and `statements` only read.

## Backend files in each module
`model.go` tables · `dto.go` JSON · `repository.go` SQL · `service.go` rules · `handler.go` HTTP · `service_test.go` rules · `api_integration_test.go` real database

## Frontend files in each feature
`api.ts` calls and types · `queries.ts` TanStack Query keys and hooks · `<Name>Page.tsx` · `<Name>Form.tsx` · `<name>.test.tsx`

## Every module is finished only when
- [ ] The behavior works through the real screen, API and database
- [ ] Loading, empty, error and success states exist
- [ ] User B gets 404 for every record of user A, tested through the API
- [ ] All commands in `AGENTS.md` pass
- [ ] Screens were looked at in 390x844 and 1366x820, light and dark, with no sideways scroll
- [ ] `DEVELOPMENT_PROGRESS.md` is updated
