<img src="logo.svg" width="48" alt="">

# Database

The schema is written and tested in `backend/migrations`. Change it only with a new migration.

| File | Tables |
| --- | --- |
| 000001 identity | `users`, `sessions`, `audit_events` |
| 000002 ledger | `accounts`, `categories`, `transactions`, `transaction_lines`, `transaction_references`, `account_checks` |
| 000003 planning | `plan_items`, `plan_settlements` |
| 000004 wealth | `goals`, `investments`, `investment_valuations`, `debts`, `allocations`, `distribution_rules` |
| 000005 forecast | `purchase_checks`, `forecast_snapshots` |
| 000006 capture | `raw_messages`, `attachments` |
| 000007 keep settled plan | planned amount and day on `plan_settlements` |
| 000008 identify moves | `client_id` on `allocations`, so a move sent twice counts once |

## Lines for each kind of entry
Plus puts money in, minus takes it out. `A` is the amount and `F` the fee.

| Entry | Lines |
| --- | --- |
| Opening balance | account +A, equity −A |
| Income | account +A, income category −A |
| Expense | account −(A+F), category +A, Fees +F |
| Transfer | from −(A+F), to +A, Fees +F |
| Investment payment | account −(A+F), investment +A, Fees +F |
| Investment made before the system | investment +A, equity −A |
| Money back from an investment | account +A, investment −A |
| Lend | account −(A+F), debt +A, Fees +F |
| Borrow | account +A, debt −A |
| Lent before the system | debt +A, equity −A |
| Borrowed before the system | debt −A, equity +A |
| Repayment to you | account +A, debt −A |
| Repayment by you | account −(A+F), debt +A, Fees +F |
| Unexplained difference | account ±A, Unexplained category ∓A |
| Reversal | every line of the original with the opposite sign |

With `F = 0` there is no fee line.

## Figures and how to get them
| Figure | Calculation |
| --- | --- |
| Account balance | sum of its lines |
| Total money | sum of all account balances |
| Set aside in an account | sum of its `allocations` |
| Free in an account | balance − set aside |
| Akiba in a goal | sum of its `allocations` |
| Paid into an investment | sum of its plus lines; money back is its minus lines |
| Owed to you, owed by you | sum of a debt's lines, above or below zero |
| Unexplained in an account | latest check `actual` − balance at `checked_at` |
| Net worth | total money + latest investment values (or paid in) + owed to you − owed by you |

## What the database itself refuses
A transaction that does not add up to zero, the same reference twice in one account, editing or deleting a line, linking to another user's record, and reading another user's rows. `migrations/tests/ledger_rules.sql` proves each one.

## Reversals
A reversal has the same `occurred_at` as the original, so past balances become correct too. Statements leave out both. History shows both, with `created_at` as the time of the correction.
