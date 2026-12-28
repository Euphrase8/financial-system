# 10 Offline

**Result:** you can record an expense with no connection.
**Ready:** the app already opens offline through `public/sw.js`.

## Work
- [ ] Keep profile, accounts and categories on the device for the Add form. Remove them at sign-out
- [ ] Entries made offline wait in IndexedDB with their `client_id` and show "Waiting to send" in Activity
- [ ] Send in order when the connection returns or the app opens. The server stores each once
- [ ] A refused entry stays in the list with its reason and an Edit button. It is never dropped
- [ ] Balances on screen say when they were last updated, and never mix in unsent entries silently
- [ ] When a new version is ready, offer Update; do not reload while a form is open
- [ ] Signing out with unsent entries asks first

## Tests
- [ ] Playwright: go offline, record three entries, close, open, go online: three entries, once each
- [ ] The connection drops after the server saved but before it answered: still one entry
- [ ] After sign-out nothing personal is left in IndexedDB, local storage or caches

## Gate
- [ ] Works in flight mode on a real phone
- [ ] General checklist in `00-overview.md`
