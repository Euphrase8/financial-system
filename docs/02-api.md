<img src="logo.svg" width="48" alt="">

# API

Base path `/api/v1`. JSON in and out. Session in an HttpOnly cookie. Writes need the header `X-Requested-With: app`.

- One record: `{"data": {...}}`. A list: `{"data": [...], "total": 120, "page": 1, "limit": 20}`.
- Error: `{"error": {"code", "message", "fields", "request_id"}}` with 400, 401, 403, 404, 409, 422, 429 or 500.
- Money: integer minor units, field names such as `amount`, `fee`, `balance`.
- Day: `2026-12-28`. Moment: RFC 3339 with offset. Month: `2026-12`.
- Unknown fields are refused. Limits: amount 1 to 1,000,000,000,000,000; fee not below 0; `occurred_at` not more than one day ahead.

## Endpoints
| Module | Method and path | Purpose |
| --- | --- | --- |
| identity | `POST /auth/register`, `POST /auth/sign-in`, `POST /auth/sign-out` | sessions |
| | `GET /auth/options` | whether this server can send email and do two-step sign-in |
| | `POST /auth/verify` | second step: `challenge` from sign-in and `code` from the app, or a recovery code |
| | `POST /auth/forgot-password`, `/auth/reset-password`, `/auth/verify-email`, `POST /me/email/verify` | links by email; each works once |
| | `POST /auth/passkey/start`, `/auth/passkey/finish` | sign in or unlock with a passkey |
| | `GET /me/passkeys`, `POST /me/passkeys/start`, `/finish`, `DELETE /me/passkeys/:id` | passkeys; adding asks for the password |
| | `POST /auth/pin`, `POST /auth/pin/forget` | sign in or unlock with the PIN of this device, which also needs its cookie; forget that PIN. 409 `pin_removed`: use the password |
| | `GET /me/pins`, `POST /me/pin`, `DELETE /me/pins/:id` | devices with a PIN; setting one asks for the password |
| | `POST DELETE /me/two-step`, `POST /me/two-step/confirm` | authenticator app; the confirmation gives ten recovery codes |
| | `GET /me/devices`, `DELETE /me/devices/:id` | where the person is signed in |
| | `GET /me`, `PATCH /me` | profile, daily limit, emergency minimum, setup finished |
| | `POST /me/password`, `GET /me/export`, `DELETE /me` | change password, take data, leave |
| ledger | `GET POST /accounts`, `PATCH /accounts/:id` | accounts with balance, set aside and free |
| | `POST /accounts/:id/checks`, `POST /accounts/:id/checks/adjust` | compare with the real balance, record the difference |
| | `GET POST /categories`, `PATCH /categories/:id` | categories |
| | `GET POST /transactions`, `GET PUT /transactions/:id` | list with filters, record, open, correct |
| | `POST /transactions/:id/void` | cancel with a reversal |
| planning | `GET POST /plan/items`, `PATCH /plan/items/:id` | salary, income and monthly purchases; `?month=2026-12` gives those due that month with status, expected and actual |
| | `POST DELETE /plan/items/:id/skip` | skip or restore one month: `{"period": "2026-12"}` |
| | `GET /plan/daily` | limit, spent today, left, average, last 14 days |
| wealth | `GET POST /goals`, `GET PATCH /goals/:id`, `POST /goals/:id/moves` | akiba; a move sets aside or releases |
| | `GET POST /investments`, `GET PATCH /investments/:id` | by title |
| | `POST /investments/:id/payments`, `/returns`, `/valuations`, `/moves` | pay, money back, new value, set aside |
| | `GET POST /debts`, `PATCH /debts/:id`, `POST /debts/:id/repayments` | lent and borrowed |
| | `GET PUT /distribution-rules`, `POST /distribution-rules/preview` | how income is split |
| forecast | `GET /forecast?days=90` | expected balance by day |
| | `POST /forecast/check` | Can I buy this? Stores nothing |
| | `GET /forecast/checks`, `POST /forecast/checks`, `DELETE /forecast/checks/:id` | questions kept until they are safe |
| dashboard | `GET /dashboard` | everything on Home in one answer |
| | `GET /dashboard/analytics?period=4w` | charts of Home; `13w` and `12m` as well |
| | `GET /dashboard/spending` | what each day of this month and up to five before it cost, newest first |
| statements | `GET /statements/:type`, `GET /statements/:type/export?format=pdf` | preview and file |
| capture | `POST /capture/sms`, `GET /capture/messages`, `POST /capture/messages/:id/ignore`, `/link` | keep messages, review list with a proposal each, leave out, same as an entry that exists |
| | `POST /capture/import` | read a CSV or Excel statement; returns rows, saves nothing |
| | `POST /capture/import/save` | save the chosen rows together or none, and compare the closing balance |
| | `GET POST /attachments`, `GET DELETE /attachments/:id` | receipts and documents. The list takes `transaction_id` or `investment_id`; a file goes as a form with `client_id` and one of the two |

## Record a transaction
```json
POST /transactions
{
  "client_id": "b1f7…", "type": "expense", "amount": 1500000, "fee": 50000,
  "account_id": "…", "to_account_id": null, "category_id": "…",
  "occurred_at": "2026-12-28T13:05:00+03:00", "payee": "Shop", "note": "",
  "reference": "ABC123", "to_reference": "", "source": "manual",
  "plan_item_id": null, "period": null,
  "distribution": [{"goal_id": "…", "amount": 20000000}],
  "message_ids": []
}
```
The list takes `q`, `account_id`, `category_id`, `investment_id`, `debt_id`, `type`, `from`, `to`, `corrections=true`, `page` and `limit`, and adds `days` with the change of each whole day. With `account_id` each row has the `balance` after it. `GET /accounts?at=` gives the balances of a moment.
`plan_item_id` and `period` come together and settle that month; a second payment is 409. `message_ids` names the pasted message, or the two of a transfer; a message that is already recorded is 409.
A correction without `distribution` keeps what was set aside. A payment or a debt with `"before": true` has no account: it happened before the system.
Accounts, categories and checks use their `client_id` as `id`. An account also takes `opening_balance` and `opening_on`.

`type` is `income`, `expense` or `transfer`. `distribution` is only for income and cannot be more than its amount. A repeated `client_id` answers 200 with the first transaction instead of 201.

## Can I buy this?
```json
POST /forecast/check
{"title": "Phone", "amount": 80000000, "fee": 0, "buy_on": "2026-12-28", "target_on": "2027-01-31"}

{"data": {
  "verdict": "not_yet",
  "target": {"on": "2027-01-31", "without": 202000000, "with": 122000000},
  "lowest": {"on": "2027-01-24", "free": -17500000},
  "max_now": 12500000,
  "first_safe_on": "2027-02-25",
  "accounts": [{"id": "…", "name": "CRDB", "free": 90000000, "enough": true}],
  "late_income": [], "possible_income": [],
  "series": [{"on": "2026-12-28", "without": 170000000, "with": 90000000}]
}}
```
