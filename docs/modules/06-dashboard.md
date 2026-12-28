<img src="../logo.svg" width="48" alt="">

# 06 Dashboard

**Result:** Home answers "how am I doing?" in five seconds.
**Tables:** none. It reads through the other modules.

## Home, top to bottom
1. **Free to spend**, the leading figure: the most you can spend today and stay safe. Total money under it.
2. Left for today, from the daily limit.
3. Warnings, only when they exist: a late bill, late salary, unexplained money, an account below zero, akiba that was spent.
4. Next bills until payday, with Pay. Days to payday.
5. Accounts with their balances.
6. This month: income, spending by category (`BarList`), fees paid.
7. Akiba and investment progress.

On a computer, 1 to 4 sit left and 5 to 7 right. On a phone, today's limit is inside the leading card, actions follow the balances, and spending has three views to swipe: this month against the last one, categories, and up to six months.

## Work
- [x] `GET /dashboard` in one read-only transaction, so the figures agree with each other
- [x] Eye button that hides amounts, remembered on the device
- [x] Every figure opens the list behind it
- [x] Refresh after any entry by invalidating the query keys in one place
- [x] A new user sees the next setup step, not zeros

## Tests
- [x] Total equals the sum of accounts; free to spend equals `max_now` from the forecast
- [x] No more than 20 queries however many entries exist
- [ ] Home shows its content in under 2 seconds on a slow 4G profile

## Gate
- [x] Everything important fits the first phone screen
- [ ] General checklist in `00-overview.md`
