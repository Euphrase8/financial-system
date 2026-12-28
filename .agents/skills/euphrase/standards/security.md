# Security standard

Mandatory on every project. Nothing here is traded for speed or fewer tokens.
Follow current OWASP guidance (Top 10, ASVS, Cheat Sheets) where this is silent.

## Access
- Deny by default. Every protected endpoint verifies identity, permission,
  tenant and record scope on the server. Hiding a button is not security.
- Tenant and user identity come from the verified session, never from the
  request body, query or a client header.
- Return 404 for records outside the caller's scope so their existence does not leak.

## Input and output
- Validate type, length, range and allowed values on the server. Reject unknown fields on writes.
- Parameterized SQL only. Sort and filter columns come from an allowlist.
- Let React escape output. `dangerouslySetInnerHTML` needs a sanitizer and a reason.
- Uploads: check size and real content type, rename, store outside the web root,
  authorize each download.
- Outbound requests to user-supplied URLs need an allowlist and blocked private ranges.

## Sessions
- Argon2id or bcrypt (cost 12 or more) for passwords.
- HttpOnly, Secure, SameSite cookies for browser sessions, with CSRF protection.
  Never keep tokens in `localStorage`.
- Rotate on login and privilege change. Revoke on logout, reset and deactivation.

## Platform
- HTTPS, HSTS, CSP, `nosniff`, frame and referrer policies. Explicit CORS origins.
- Rate limits on login, reset, verification codes, search and export.
- Secrets live in environment or a secret store; never in code, images, logs or Git.
- Errors shown to clients carry a code, a safe message and a request ID only.
- Never log passwords, tokens, codes, full identity numbers or payment data.
- Audit sensitive actions: who, what, which record, when, from where, result.
- Scan dependencies in CI: `govulncheck`, `npm audit`.

## If a secret leaks
Revoke or rotate it first, then remove it. Deleting it from Git does not undo exposure.
