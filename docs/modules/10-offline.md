<img src="../logo.svg" width="48" alt="">

# 10 Offline

**Result:** you can record an expense with no connection.
**Ready:** the app already opens offline through `public/sw.js`.

## Work
- [x] Keep profile, accounts and categories on the device for the Add form. Remove them at sign-out
- [x] Entries made offline wait in IndexedDB with their `client_id` and show "Waiting to send" in Activity
- [x] Send in order when the connection returns or the app opens. The server stores each once
- [x] A refused entry stays in the list with its reason and an Edit button. It is never dropped
- [x] Balances on screen say when they were last updated, and never mix in unsent entries silently
- [x] When a new version is ready, offer Update; do not reload while a form is open
- [x] Signing out with unsent entries asks first

Only new entries wait. A correction, a check or a receipt needs the server and says so. The tests run in the installed Edge against the built app; set `E2E_BROWSER=chrome` for Chrome.

## Tests
- [x] Playwright: go offline, record three entries, close, open, go online: three entries, once each
- [x] The connection drops after the server saved but before it answered: still one entry
- [x] After sign-out nothing personal is left in IndexedDB, local storage or caches

## Gate
- [ ] Works in flight mode on a real phone
- [ ] General checklist in `00-overview.md`
