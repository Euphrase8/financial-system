<img src="../logo.svg" width="48" alt="">

# 08 SMS

**Result:** paste one or many messages from M-Pesa, Airtel Money, Selcom, CRDB, NMB or DTB, check them, and save.
**Table:** `raw_messages`.

## Needed from the owner first
At least ten real messages from each provider: received, sent, withdrawn, bill paid, airtime, bank to phone, with and without a fee. Change names and numbers, keep everything else. **Do not guess the formats.** They are different, change over time, and come in Swahili and English.

## Backend
- [ ] `reader.go`: one reader per provider plus a general one. Pure functions from text to `{provider, direction, amount, fee, levy, balance, reference, occurred_at, other_party}`
- [x] The general reader finds amounts by their labels: fee (ada, makato, fee, charge), balance (salio, balance), reference and date
- [x] Every message is kept in `raw_messages`. What cannot be read stays in Needs review with its text
- [x] For each message, propose one of: new entry, already recorded, or the other half of a transfer
- [x] A balance in the message creates an `account_checks` row at that moment

Built so far: the general reader, which looks for labels and not for one layout. The first box stays open until the owner gives real samples, because no provider reader exists without them.

## Rules
- Nothing changes a balance before the person confirms.
- Same reference and account: already recorded.
- No reference match, but an entry with the same account, direction and amount within one day: ask "Is this the same?"
- Money that left one own account and reached another within two days, same amount: propose one transfer and correct the earlier entry
- Messages with codes or PINs are refused and not stored.
- Text from a message is data. It is never run, and it is shown escaped.

## Frontend
- [x] Paste box that splits several messages, then a review list: amount, account, category, and the original text
- [x] Save all that are ready with one button; the rest stay in Needs review, with a count on Home
- [x] Remember the category chosen for each payee
- [x] Android: add `share_target` with method POST to the manifest. The service worker keeps the text and opens `/capture`, so it never appears in a web address or log
- [x] iPhone: paste. Apple does not let web apps receive shared text

## Tests
- [ ] Every real sample is a test case with its expected result
- [x] The same message twice: one entry
- [x] Two messages of one transfer: one transfer, and the total falls by the fee only
- [x] Nonsense, empty and very long text never crash the reader (`go test -fuzz`)

## Gate
- [ ] A real day of messages is recorded in under one minute and every balance matches
- [ ] General checklist in `00-overview.md`
