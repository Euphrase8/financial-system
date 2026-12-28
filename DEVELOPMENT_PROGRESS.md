<img src="docs/logo.svg" width="48" alt="">

# Development progress

**Phase:** Modules 01 to 10 are built and tested, and the parts of Module 11 that need no server, company or lawyer. The owner said to build all modules before the real week, so the owner boxes in the gates are still open.
**Next task:** the owner's boxes below. Then put it online with `deploy/RUNBOOK.md`.

## Completed
- Softly filled input fields and new buttons across the app
- After the first password sign-in or sign-up, a phone sets a 4-digit PIN, then offers Face ID, Touch ID or fingerprint. A computer offers Windows Hello or Touch ID. Settings, Security has both
- From then on the app opens on "Welcome back" with a keypad, also after a sign-out and without a connection. The sign-in page itself has only email and password
- Phones: a floating glass bar, and long pages split into parts with one open at a time (`useParts`). Computers show the whole page
- Selcom Microfinance Bank is its own provider beside Selcom Pesa, also when messages are read. Home, Accounts has Add account
- Page header stays at the top on every page. Home has charts for 4 weeks, 3 months or 12 months from `GET /dashboard/analytics`
- Messages name both own accounts: by the last 4 digits (`accounts.number_end`), provider, name or balance. Only a sure one is ready to save; otherwise the row asks
- Project structure, design tokens and interface components from the `euphrase` templates
- Install screen, app manifest, icons and offline opening
- Database schema for modules 01 to 09, up and down
- Module 11, local part: confirmed email, password reset, two-step sign-in, passkeys with an app lock, signed-in devices, drafts of privacy notice and terms, the API's own database login, backup, restore and alert scripts
- Module 10: entries made offline wait on the device and are sent once, balances show their time, update offer, sign-out clears the device
- Module 09: CSV and Excel statements, receipts read on the device, documents on investments
- Module 08: paste or share messages, review list, duplicates and transfer halves. Readers for single providers wait for real samples
- Module 07: statements of any period on screen and as PDF, Excel or CSV
- Module 06: Home with free to spend, warnings, bills until payday, this month, hidden amounts, next setup step
- Module 05: Can I buy this?, kept questions, last month against its prediction, `GET /forecast`
- Module 01: sign-up, sign-in, sessions, profile, money settings, password, export, delete account, theme, frame
- Module 03: salary, other income, monthly purchases, month status, pay and skip, daily use, planned events for the forecast
- Module 04: akiba goals, investments, debts, income split by rule, net worth, free money by account
- Module 02: accounts, categories, entries, transfers with fees, corrections, balance checks, first-run setup, Activity, account statements

## Pending
- Owner: real balances and one real week (gate 02); real salary, monthly purchases and daily limit (gate 03)
- Owner: a real purchase against the forecast, a real statement month, real messages and receipts, a real phone in flight mode, and Face ID or fingerprint there (needs the app at an https address)
- Module 11: server, domain, mail company, payment company and prices, lawyer, outside security test, five to ten test users

## Decisions
- `internal/app` connects modules to HTTP, and `internal/apptest` drives the whole API in tests.
- Attempts are counted in the memory of the one API process. More than one process needs a shared store.
- An opening balance is dated at the start of its day. The Add form warns when an entry is from before it.
- `platform/once` shares rows between modules inside one read-only answer. Writes never use it.
- User transactions prefer hash joins. With old statistics a nested loop read a year of entries for every line and took over 10 seconds.
- The eye button works inside `moneyText`, so it covers every amount in the app.
- Sign-in and install screens show the 500 shilling coin, both sides, over banknote line work (`CoinScene`, `Guilloche`). The coin faces are our own drawings of the Bank of Tanzania design; ask the Bank about using currency images before customers see them. All fields share one look in `field-look.ts`.
- The theme follows the device until the person chooses. Sign-in, install and setup have a theme button; inside the app it is in Settings.
- Sign-up signs the person in at once. Unconfirmed emails can use the app; Settings shows the state.
- Sign-up says when an email is already used, because it signs in at once. Five sign-ups an hour from one address limit guessing.

- A settled month stores the amount and day that were planned then, so later changes do not rewrite it.
- Rules about days live in `internal/platform/calendar`, used by planning and forecast.
- Income whose set-aside money was already used, and a debt with repayments, cannot be cancelled (409). Correct them instead.
- An investment without a valuation is worth what was paid in less the money back.
- Every day-based service takes a clock, so tests run on the exact dates of the worked example.
- Predictions round the daily average up to a whole shilling.
- Daily use leaves out fees, because their category is not a daily one.

- The API runs as `finance_identity` in every test, so a missing grant fails a test instead of production.
- The app PIN is its own, never one of a bank or mobile money, and the screens say so. It works only with a random secret in an HttpOnly cookie of that device; the server stores a mix of both. Five wrong tries end it. It stands for both sign-in steps, like a passkey.
- A device keeps the first name for the greeting after a sign-out, until "Not me". "Not me", a password reset, and signing a device out from another one end its PIN; a password change ends the PINs of the other devices.
- A password reset removes the passkeys, PINs and all sessions, and leaves two-step sign-in on. Losing the phone and the recovery codes needs help from the operator.
- Where a fingerprint or face is set, it is asked for as soon as the app is seen, but not right after signing out. Safari may want a tap first; a tap anywhere asks again.
- Below 64rem Home is its own page (`PhoneHome`): one card that leads, then sections split by thin lines. The full charts are at `/?view=charts`.
- Below 64rem pages slide with view transitions (`app/slide.ts`): deeper from the right, back to the right, between the four pages of the bar at once. Browsers without them change at once. `navigate(to, beside)` opens a page of the bar beside the one before it.
- Every phone page has the same parts: `PageHeader` with a way back and `HeaderAction` icons, `useParts` names over a line, rows split by lines, icons without a background. `line-icons.tsx` holds the icons of the actions.
- The app lock guards the screen of one device. It does not encrypt what the device keeps.

## Known issues
- The install screen was checked in desktop Chrome imitating phones. Try it on a real iPhone and a real Android phone.
- The Docker files were not run here, because Docker is not installed. Development uses the installed PostgreSQL.
- `go test -race` needs a C compiler. This computer has none installed; the runs below used a temporary one.

## Verification

| Check | Command | Result | Date |
| --- | --- | --- | --- |
| Logo without a background in the app, icons, PDF statements, emails and docs: 178 web tests, 6 browser tests, types, lint, build, server tests with race | see `AGENTS.md` | passed; `TestLongTextIsQuick` and one planning test were too slow under load and passed when run again | 2026-12-28 |
| Round avatar, larger action icons, colored amount for today: 178 web tests, 6 browser tests, types, lint, build; seen at 390x844 light and dark and 360x640 | see `AGENTS.md` | passed | 2026-12-28 |
| Sliding pages, action icons, export sheet, one page template: 178 web tests, types, lint, build | see `AGENTS.md` | passed | 2026-12-28 |
| Same: browser tests | `npm run test:e2e` | 6 passed | 2026-12-28 |
| Same: every phone page, a page while it slides, an export | browser, 390x844 light and dark, 1366x768 | passed | 2026-12-28 |
| Phone Home, sheets, fingerprint or face first: 174 web tests, types, lint, build | see `AGENTS.md` | passed | 2026-12-28 |
| Same: browser tests, the app opens with the fingerprint by itself | `npm run test:e2e` | 6 passed | 2026-12-28 |
| Same: all server packages with the race detector | `go test -race` | passed; `TestLongTextIsQuick` went over its time under load and passed alone | 2026-12-28 |
| Same: Home, sheets, swipes by touch, PIN keypad on short screens | browser, 360x640, 390x844 and 1366x768, light and dark | passed | 2026-12-28 |
| App PIN and Welcome back: 167 web tests, build; all server packages with the race detector | see `AGENTS.md` | passed | 2026-12-28 |
| Same: browser tests, one as a phone with a simulated fingerprint | `npm run test:e2e` | 6 passed | 2026-12-28 |
| Glass bar, phone parts, fields, Face ID offer: 161 web tests, build | see `AGENTS.md` | passed | 2026-12-28 |
| Same: browser tests, with a simulated fingerprint device | `npm run test:e2e` | 6 passed | 2026-12-28 |
| Same: race detector, all server packages | `go test -race` | passed; `TestLongTextIsQuick` went over its time under load and passed alone | 2026-12-28 |
| Module 11: 200 people at once | `TestTwoHundredPeople` | 95 of 100 answers in 28 ms, 255 answers a second | 2026-12-28 |
| Module 11: every route with another person's record, and without a session | `TestEveryRecordIsPrivate` | 404 and 401 | 2026-12-28 |
| Module 11: passkey, lock, two steps, email links | `e2e/security.spec.ts` | passed in Edge | 2026-12-28 |
| Module 11: Settings, lock, sign-in, privacy notice | browser, 390x844 and 1366x820 | passed | 2026-12-28 |
| Module 11: dump restored into a new database | `deploy/restore-check.sh` | same totals | 2026-12-28 |
| Module 03: pay, real amount against plan, daily use, forms | browser, 390x844 and 1366x820, light and dark | passed | 2026-12-28 |
| Module 04: wealth, investment, account split, income rule | browser, 390x844 light and 1366x820 dark | passed | 2026-12-28 |
| Module 05: question, answer, line, kept question, Plan page | browser, 390x844 light and 1366x820 dark | passed | 2026-12-28 |
| Module 10: browser tests | `npm run test:e2e` | 6 passed in Edge, with the security headers of production | 2026-12-28 |
| Module 09: 5,000 rows | `TestLargeImport` | read in 0.2 s, saved in 10 to 12 s | 2026-12-28 |
| Module 08: random text against the reader | `go test -fuzz FuzzRead`, 20 s | no crash | 2026-12-28 |
| Module 07: 3,000 rows as PDF, 159 pages, a header on each | `TestLongPDF` | under 2 s | 2026-12-28 |
| Module 07: one PDF and one Excel file opened and looked at | PDF reader, Excel | passed | 2026-12-28 |
| Module 06: Home, eye button | browser, 390x844 light and 1366x820 dark | passed | 2026-12-28 |
| A year of entries (4,300) with old statistics | `TestAYearOfEntriesAnswersFast` | 15 ms | 2026-12-28 |
| Schema up, down, up on PostgreSQL 19 | `migrate` | passed | 2026-12-28 |
| Money rules in SQL | `ledger_rules.sql` | passed | 2026-12-28 |
| API format, vet, tests with race detector | see `AGENTS.md` | passed | 2026-12-28 |
| Known vulnerabilities | `govulncheck ./...`, `npm ci` audit | none | 2026-12-28 |
| Web types, lint, 158 tests, build | see `AGENTS.md` | passed | 2026-12-28 |
| Setup, expense in 3 taps, transfer preview, correction, balance check, statement | browser, 390x844 and 1366x820, light and dark | passed | 2026-12-28 |
| New sign-in design: sign in, focused field, forms, install screen | browser, 360x640, 390x844 and 1366x820 | passed | 2026-12-28 |
| Sign up, set daily limit, reload | browser, 390x844 and 1366x820, light and dark | passed | 2026-12-28 |
