# 09 Import and receipts

**Result:** a bank statement fills missing entries, and receipts are kept as proof.
**Table:** `attachments`.

## Statement import
- [ ] CSV and Excel up to 5 MB and 5,000 rows. Find the header by names such as date, details, debit, credit, balance, reference; let the person map columns when it is unclear, and remember that per account
- [ ] Each row is marked new, already recorded or unsure, with the same rules as Module 08
- [ ] Nothing is saved before Import. All chosen rows are saved together or not at all
- [ ] After importing, compare the statement's closing balance with the account and show any difference
- [ ] PDF statements: build only with a real sample from each bank, because layouts differ. Until then, say which formats work
- [ ] Reuse `ImportDialog`

## Receipts
- [ ] Photo or file on an entry or an investment. The phone shrinks photos to 1,600 px first
- [ ] The server checks size and real file type, renames, and checks ownership on every download
- [ ] Reading the receipt happens on the phone with `tesseract.js`, hosted with the app and loaded only when used, so photos are not sent to another company
- [ ] It proposes shop, date and total. The person confirms; if it is unsure the fields stay empty
- [ ] If a payment with that amount exists within two days, attach to it instead of adding a second expense

## Tests
- [ ] Import a file that overlaps typed entries: no duplicates
- [ ] A broken row names its line and imports nothing
- [ ] A renamed program, a 6 MB file and another user's file are refused
- [ ] Opening the receipt while signed out is 401

## Gate
- [ ] One real statement and five real receipts work on a phone
- [ ] General checklist in `00-overview.md`
