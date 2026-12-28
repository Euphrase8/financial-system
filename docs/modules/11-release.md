<img src="../logo.svg" width="48" alt="">

# 11 Ready to sell

First use it yourself for one full month with nothing left Unexplained. Fix only; add nothing.

## Put it online
- [ ] A server, a domain and HTTPS, following `deploy/RUNBOOK.md`
- [ ] Separate database passwords for migrations and for the API; the API's role is not a superuser
- [ ] Encrypted disk and daily encrypted backup kept somewhere else. Restore one and compare the totals
- [ ] Alerts for errors, disk space and a failed backup
- [ ] `checklists/production-readiness.md` and `security-review.md` from the euphrase skill

Ready for that day, but not used on a server yet: `deploy/roles.sql` (the API's own login, tried in an undone transaction),
`backup.sh`, `restore-check.sh` (a local dump was restored and the totals matched), `watch.sh` and the runbook.
The privacy notice and the terms are drafts in English and Swahili at `/privacy` and `/terms`. A lawyer must read them and the
words in square brackets are missing, so their box stays open.

## Accounts for other people
- [x] Verified email, password reset, two-step sign-in with an authenticator app. Messages need a mail company: set `MAIL_*`. In development they are files in `backend/tmp/mail`
- [x] Unlock the installed app with fingerprint or face (passkey). Tried with the virtual device of Edge; try a real phone after the site has HTTPS
- [x] A PIN for the app on each phone, asked after the first sign-in. Then the app opens on "Welcome back" with the PIN, fingerprint or face
- [x] Signed-in devices, with sign out for each
- [ ] Plans and payment. Payment details stay with the payment company
- [ ] Privacy notice and terms, in English and Swahili

## Law in Tanzania, to confirm with a lawyer
- [ ] Registration with the Personal Data Protection Commission
- [ ] Financial transactions handled as sensitive personal data
- [ ] Permission before personal data is stored or processed outside Tanzania; this decides the hosting
- [ ] How to report a data breach
- [ ] Whether a system that only records money needs anything from the Bank of Tanzania

## Tests
- [x] Two users try every endpoint with each other's IDs: always 404. `internal/app/isolation_integration_test.go` walks the real list of routes, so a new one cannot be forgotten
- [x] 200 people at once: 95 of 100 answers in under 300 ms. Measured 28 ms on the owner's computer; repeat on the server: `go test -tags "integration load" -run TwoHundred -v ./internal/app`
- [ ] A person outside the team tests its security

## Gate
- [ ] Five to ten test users finish a month
- [ ] Export and delete account work for a real user
