# 11 Ready to sell

First use it yourself for one full month with nothing left Unexplained. Fix only; add nothing.

## Put it online
- [ ] A server, a domain and HTTPS, following `deploy/RUNBOOK.md`
- [ ] Separate database passwords for migrations and for the API; the API's role is not a superuser
- [ ] Encrypted disk and daily encrypted backup kept somewhere else. Restore one and compare the totals
- [ ] Alerts for errors, disk space and a failed backup
- [ ] `checklists/production-readiness.md` and `security-review.md` from the euphrase skill

## Accounts for other people
- [ ] Verified email, password reset, two-step sign-in with an authenticator app
- [ ] Unlock the installed app with fingerprint or face (passkey)
- [ ] Signed-in devices, with sign out for each
- [ ] Plans and payment. Payment details stay with the payment company
- [ ] Privacy notice and terms, in English and Swahili

## Law in Tanzania, to confirm with a lawyer
- [ ] Registration with the Personal Data Protection Commission
- [ ] Financial transactions handled as sensitive personal data
- [ ] Permission before personal data is stored or processed outside Tanzania; this decides the hosting
- [ ] How to report a data breach
- [ ] Whether a system that only records money needs anything from the Bank of Tanzania

## Tests
- [ ] Two users try every endpoint with each other's IDs: always 404
- [ ] 200 people at once: 95 of 100 answers in under 300 ms
- [ ] A person outside the team tests its security

## Gate
- [ ] Five to ten test users finish a month
- [ ] Export and delete account work for a real user
