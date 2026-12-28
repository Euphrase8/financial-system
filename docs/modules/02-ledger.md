<img src="../logo.svg" width="48" alt="">

# 02 Ledger

**Result:** every account and every movement is recorded, and the cumulative balance is always right. This is the most important module.
**Tables:** `accounts`, `categories`, `transactions`, `transaction_lines`, `transaction_references`, `account_checks`.

## Backend
- [x] `Post`: builds the lines from `docs/01-database.md`, checks them, saves, then runs `OnPosted`
- [x] `Void`: marks the original, adds the reversal, removes its references so they can be used again, runs `OnVoided`
- [x] `Correct`: void and post in one database transaction
- [x] Balances: per account, on any moment, and free (balance − set aside; set aside is 0 until Module 04)
- [x] List filters: text, account, category, type, from, to, show corrections. Newest first, 30 a page
- [x] With an account filter, each row also has the running balance after it
- [x] Checks: save the real balance, return the difference; `adjust` records it under Unexplained
- [x] Starting categories
  - Out, daily: Food, Transport, Airtime and data, Shopping, Entertainment, Other
  - Out: Rent, Electricity, Water, Internet, Health, Education, Family support, Giving, Fees, Unexplained
  - In: Salary, Side work, Business, Gift, Refund, Interest, Other income, Unexplained

## Rules
- A transfer needs two different accounts. Archived accounts take no new entries.
- An account can be archived only at a balance of zero. Accounts are never deleted.
- A balance below zero is allowed, because records can arrive late, but the account shows a warning.
- System categories (Fees, Unexplained) cannot be renamed or archived.
- A reversal cannot be voided, and an entry can be voided once.
- An opening balance is an entry like any other, dated when tracking begins.

## Frontend
- [x] First-run setup with `Wizard`: choose accounts (M-Pesa, Airtel Money, Selcom, CRDB, NMB, DTB, Cash, other), type today's balance for each, set daily limit and emergency minimum. Then `setup_completed_at` is set
- [x] Add form: Expense, Income and Transfer tabs; amount first and focused; account, category, date; fee, payee, reference and note under More. Remembers the last account and category of each type
- [x] For a transfer, show "CRDB −100,500, M-Pesa +100,000, fee 500" before saving
- [x] Activity: rows grouped by day with a day total, search, filters, detail with Correct and Cancel entry
- [x] Accounts: balance, last check, Check balance, archive. An account page shows its running statement
- [x] Offer amounts typed recently and payees typed before

## Tests
- [x] One table-driven test for the lines of every entry type, with and without a fee
- [x] Transfer 100,000 with a fee of 500: the total falls by 500 only
- [x] The same `client_id` twice, also at the same time: one transaction
- [x] The same reference twice in one account: 409 naming the first entry
- [x] Correct 5,000 to 50,000: the balance is right today and on past dates, and history shows both
- [x] Withdraw 50,000 cash, spend 20,000: cash in hand is 30,000
- [x] A check that is 3,000 off shows 3,000 Unexplained, and adding the forgotten entry brings it to zero
- [x] 200 random entries: the sum of all lines is zero and each balance equals its running statement

## Gate
- [ ] The owner enters real balances and one real week, and every account matches its bank or phone
- [x] Recording a simple expense takes at most four taps after typing the amount
- [x] General checklist in `00-overview.md`
