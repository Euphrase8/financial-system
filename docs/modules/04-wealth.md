<img src="../logo.svg" width="48" alt="">

# 04 Wealth

**Result:** akiba, investments and debts are tracked, and each income is distributed by your rule.
**Tables:** `goals`, `investments`, `investment_valuations`, `debts`, `allocations`, `distribution_rules`.

## Two different ideas
- **Set aside:** the money is still in your account but reserved. Stored in `allocations`; no transaction.
- **Paid:** the money left your account for the land, car or house. A real transaction.

## Backend
- [x] Goals: name, target, target date, amount held, amount by account, progress, expected finish
- [x] Investments by title: paid in, money back, set aside, current value, what is left to the target, every payment
- [x] Debts: person, direction, due date, repayments, outstanding
- [x] Distribution rule for salary and for other income: ordered steps, each a fixed amount or a percent, into a goal or an investment
- [x] `preview`: what an income of this amount would set aside
- [x] `OnPosted`: income with `distribution` creates `allocations` linked to it. `OnVoided` adds the opposite ones
- [x] `wealth.SetAside(ctx, tx)` per account, for the ledger's free balance
- [x] `wealth.Events(...)`: set-asides on each expected income, and money you owe on its due date

## Rules
- You cannot set aside more than is free in that account.
- The steps run in order. If the income is too small, later steps get what is left, or nothing.
- Percent steps use the full income, rounded down to whole shillings.
- An investment payment first uses what is set aside for it in the same account, then free money.
- Paying before the system existed uses equity, so no account changes.
- Current value is the latest valuation, or paid in when there is none. Both are always shown.
- Expected finish uses the salary rule only. Without a rule, no date is shown.
- Money others owe you is not counted in a prediction.

## Frontend
- [x] Wealth page: net worth, then Akiba, Investments and Debts
- [x] Goal: `Progress`, Set aside, Release, history. A reached goal draws the large tick once
- [x] Investment page: title and kind, paid in and current value side by side, payments with their account, Pay, Add value, documents (from Module 09)
- [x] Income form: the proposed distribution appears under the amount and can be changed or switched off
- [x] Rule editor: reorder steps and see an example for the current salary
- [x] Account page: a bar showing free, akiba and investment parts

## Tests
- [x] Salary 2,000,000 with akiba 200,000 and land 300,000: total rises 2,000,000 and free rises 1,500,000
- [x] Setting aside more than is free is refused, also from two devices at the same time
- [x] Land paid from CRDB and M-Pesa shows both payments under one title
- [x] Paying 500,000 with 300,000 set aside releases 300,000 and uses 200,000 free
- [x] Voiding a distributed salary also takes back what was set aside
- [x] Lend 100,000, get 40,000 back: 60,000 outstanding, and neither counts as income or expense

## Gate
- [x] Any akiba amount can be followed back to the income it came from
- [ ] General checklist in `00-overview.md`
