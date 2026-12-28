# Authentication

## When
Sign-in, registration, invitation, reset, MFA or session work.

## Rules
- Prefer a maintained identity provider or library to new protocol code.
- Web apps default to opaque server-side sessions in an HttpOnly, Secure, SameSite cookie.
  Use short-lived access tokens with rotating refresh tokens only when clients need them.
- Store only hashes of session, reset and invitation tokens.
- The same response and similar timing whether or not an account exists.
- Rate limit by account and by address. Slow down rather than lock accounts permanently.
- Passwords: at least 12 characters, long allowed, paste allowed, breached ones refused,
  no forced periodic change.

## Workflow
1. Confirm registration model, MFA need, session length and recovery path in the profile.
2. Login: verify hash, check account status, rotate the session, audit.
3. Reset: random single-use token, 30 minutes or less, revoke all sessions after use.
4. Invitation: bound to email, role and tenant; single use; expires.
5. MFA: TOTP or passkeys, hashed recovery codes, required for administrators. Reauthenticate
   before changing email, password or MFA.
6. Provide a list of sessions with revoke. Deactivating a user ends sessions at once.
7. Test expiry, reuse, rotation, concurrent refresh and revoked access.

## Output
Complete flows including failure and recovery, with tests.

## Checklist
- [ ] CSRF protection on cookie-authenticated writes
- [ ] OAuth uses state, PKCE, exact redirect addresses and verified email
- [ ] No token in URLs that get logged, or in `localStorage`

## Avoid
- Security questions and emailed passwords
- JWTs that cannot be revoked for high-privilege users
