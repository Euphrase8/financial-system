# 03 Planning

**Result:** the system knows your salary, other income, common monthly purchases and daily limit.
**Tables:** `plan_items`, `plan_settlements`.

## Backend
- [ ] Plan items: `salary`, `income` and `bill`, monthly on a day or once on a date
- [ ] Month view with a status for each item: done, skipped, late, due today, upcoming; with expected and real amounts
- [ ] `OnPosted`: an entry with `plan_item_id` and `period` settles that month. `OnVoided` opens it again
- [ ] Daily use: spent today, left today, average, last 14 days
- [ ] `planning.Events(ctx, tx, today, until)`: unsettled future items, for Module 05

## Rules
- Day 31 means the last day of a short month. An item counts from `starts_on`.
- A month can be settled once. The real amount may differ from the plan.
- Changing an amount affects months that are not settled.
- Income that is not `confirmed` never counts in a prediction; it is listed as possible.
- Daily use counts expenses in daily categories that did not settle a bill. Today is the user's day.
- The prediction uses the daily limit until there are 60 days of records, then the real average of the last 60 days.

## Frontend
- [ ] Plan page: month switcher; expected against received; monthly purchases with Pay and Skip; daily limit with the last 14 days in `ColumnChart`
- [ ] Pay opens the Add form already filled, so only the account needs checking
- [ ] Salary form: amount, payday, account
- [ ] Other income: title, amount, date, and a switch "This is confirmed"

## Tests
- [ ] Rent due on the 31st falls on 28 February 2027
- [ ] Paying settles the month, voiding opens it, and paying twice is 409
- [ ] Salary of 1,900,000 against 2,000,000 planned shows both and the difference
- [ ] An expense at 23:30 in Dar es Salaam counts for that day, not the next

## Gate
- [ ] The owner's real salary, monthly purchases and daily limit are entered and this month looks right
- [ ] General checklist in `00-overview.md`
