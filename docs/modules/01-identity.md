<img src="../logo.svg" width="48" alt="">

# 01 Identity

**Result:** you can create an account, sign in, and set the money settings everything else uses.
**Tables:** `users`, `sessions`, `audit_events`.

## Backend
- [x] `platform/database/user_tx.go`: `InUserTx(ctx, db, userID, write bool, fn)` as described in `AGENTS.md`
- [x] `platform/request`: strict JSON reading, day and month parsing, amount checks
- [x] Remove `OrganizationID` from `Principal` and from `RequireAuth`; this system is scoped by user
- [x] `identity`: register, sign in, sign out, `Authenticate`, profile, change password, export, delete
- [x] `identity.Settings(ctx, tx)`: currency, time zone, daily limit, emergency minimum, for other modules
- [x] On registration, `identity` calls `OnRegistered` hooks. Module 02 uses it to add categories
- [x] `TRUSTED_PROXY` setting, so the real address is used for rate limits

## Rules
- Passwords: 12 to 72 bytes, bcrypt cost 12. Same message and similar time for a wrong email and a wrong password.
- Session: 32 random bytes in an HttpOnly, SameSite=Lax cookie, Secure in production. Only its SHA-256 is stored. 90 days, renewed by use, replaced at sign-in.
- Changing the password signs out all other devices.
- Ten failed sign-ins for one email and address in 15 minutes give 429. Registration: five per address per hour.
- Deleting the account needs the password and removes every row through the cascade.

## Frontend
- [x] `lib/api` is ready. `auth/api.ts`: remove `requestReset` and `resetPassword` until Module 11 adds email; the links disappear by themselves
- [x] The auth type keeps `verifyCode` and `resendCode` for two-step sign-in in Module 11
- [x] `RequireSession` loads `/me`, shows a skeleton, and sends people to sign-in on 401
- [x] `components/shell/MoneyShell.tsx`: the frame from `docs/03-design.md`. Show only areas that exist
- [x] Settings page: name, daily limit, emergency minimum, theme, password, sign out, export, delete account

## Tests
- [x] Register, sign in, `/me`, sign out, then `/me` is 401
- [x] Wrong password and unknown email look the same; the eleventh try is 429
- [x] A write without `X-Requested-With` or from another origin is 403
- [x] The cookie value is not in the database
- [x] Inside `InUserTx` for A, selecting from `users` returns only A

## Gate
- [x] Sign up on a phone-size screen, set the daily limit, reload, and it is still there
- [x] General checklist in `00-overview.md`
