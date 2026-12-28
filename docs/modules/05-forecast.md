# 05 Forecast: Can I buy this?

**Result:** type an item, a price and a date, and see what is left on that date and whether it is safe.
**Tables:** `purchase_checks`, `forecast_snapshots`.
**Ready:** the calculation in `forecast/engine.go`, tested with the plan's example.

## Backend
- [ ] `service.go` builds the engine's `Input`:
  - `Free` = total money − everything set aside
  - `DailyUse` and `Emergency` from Module 03 and the settings
  - Bills, confirmed income, set-asides on income, and debts you owe
- [ ] Unpaid bills that are already late count today
- [ ] Income due today or earlier that is not recorded is **not** counted. It is returned in `late_income`
- [ ] Which accounts can pay, price and fee included, highest free balance first. If none can, name the transfer that would make it possible
- [ ] Save each check, and the first prediction of each month in `forecast_snapshots`

## Rules
- Verdict: **Safe** stays above the emergency minimum. **Tight** uses emergency money only. **Not yet** would touch bills, akiba or investment.
- The lowest balance is searched for 90 days after the purchase, not only on the chosen date.
- The first safe day is searched up to a year ahead. If there is none, say so and show the monthly gap.
- If the plan is below the minimum even without the purchase, say that first.

## Frontend
- [ ] Form: item, price, buy date (today), "What will I have on" (next payday). It answers without saving anything
- [ ] Answer in this order: verdict in one sentence, balance on the date with and without, lowest balance and its day, most you can spend, first safe day, account to use
- [ ] `TrendChart` with both lines, the emergency minimum and today
- [ ] "Record purchase" fills the Add form. "Remind me on the first safe day" saves the check to the list
- [ ] Plan page: last month's prediction against what happened

## Tests
- [ ] The API gives the worked example exactly: 1,220,000 on 31 January, −175,000 on 24 January, most 125,000, first safe day 25 February
- [ ] Recording the salary late changes the answer the same day
- [ ] Unconfirmed income changes nothing
- [ ] A bill paid today is not counted twice
- [ ] A year of data answers in under 200 ms

## Gate
- [ ] The owner checks one real purchase and agrees with the figures by hand
- [ ] General checklist in `00-overview.md`
