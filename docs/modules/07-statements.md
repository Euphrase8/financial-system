<img src="../logo.svg" width="48" alt="">

# 07 Statements

**Result:** any period, on screen or as PDF, Excel or CSV, with perfect totals.

| Type | Contents |
| --- | --- |
| `account` | opening balance, each movement, running balance, closing balance |
| `all` | every account together; own transfers appear only as their fee |
| `month` | income, spending by category, fees, akiba, investment, what was left |
| `investment` | per title: payments, source account, paid in, current value |
| `akiba` | set aside, released, progress |
| `fees` | transfers and what each provider charged |
| `debts` | who owes whom, repayments, outstanding |

## Work
- [x] One `Report` shape (title, period, summary, columns, rows, totals) and three writers. The screen uses the same shape, so all four always agree
- [x] Columns: date and time, reference, from, to, category, purpose, note, how it was entered, fee, in, out, balance
- [x] PDF with `github.com/go-pdf/fpdf` and an embedded font for all letters; A4, page numbers, header on every page
- [x] Excel with `github.com/xuri/excelize/v2`; real numbers and dates, frozen header
- [x] CSV in UTF-8. Text beginning with `=`, `+`, `-` or `@` gets a leading apostrophe
- [x] Page: type, account or title, period (this month, last month, this year, custom), preview, `ExportMenu`. On a phone the file opens the share menu
- [x] The PDF says "Personal record. Not a bank statement."
- [x] At most five years in one file; exports are rate limited and written to `audit_events`

## Tests
- [x] For every type: opening + in − out = closing, with corrections and backdated entries included
- [x] The PDF, Excel and CSV of one statement have equal totals
- [x] A 3,000-row PDF is complete, and names with special letters are readable
- [x] Open one of each in a PDF reader and in Excel, and look at them

## Gate
- [ ] One real month matches the real bank statement line by line
- [ ] General checklist in `00-overview.md`
