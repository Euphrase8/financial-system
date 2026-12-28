# Security review

Test each item. Reading the code is not a test.

## Access
- [ ] Every route refuses a missing, expired and revoked session
- [ ] Every route refuses a user without the permission
- [ ] Another tenant's and another user's IDs return 404 in detail, list, search, export, files and bulk actions
- [ ] Extra fields such as role, owner, tenant, price and status are refused
- [ ] Users cannot raise their own access or approve their own request

## Sessions
- [ ] Cookies are HttpOnly, Secure and SameSite; writes have CSRF protection
- [ ] Session rotates at login; logout, reset and deactivation revoke it
- [ ] Login and reset do not reveal accounts and are rate limited

## Input and output
- [ ] Injection attempts in search, sort and filters do nothing
- [ ] Stored markup is shown as text
- [ ] Uploads check size and content, and downloads are authorized
- [ ] User-supplied URLs cannot reach internal addresses
- [ ] Errors and logs contain no secret, SQL, stack or personal data

## Platform
- [ ] HTTPS, security headers and exact CORS origins are in place
- [ ] Database and internal ports are not public
- [ ] `govulncheck`, `npm audit` and secret scan are clean or triaged
- [ ] Sensitive actions appear in an append-only audit log
