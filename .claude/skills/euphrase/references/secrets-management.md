# Secrets management

## When
Adding credentials, configuring environments, or finding one where it should not be.

## Rules
- Real values never enter Git, images, build arguments, logs, tickets, chat or frontend
  bundles. Everything prefixed `VITE_` is public.
- `.env` is ignored. `.env.example` lists every name with a harmless sample.
- Separate credentials per environment and service, with the least access that works.
- Integration secrets stored in the database are encrypted with a key held outside it.
- Agents do not print, copy or ask for secret values. They name the variable to set.

## Workflow
1. Name the variable and add it to `.env.example` and validated configuration.
2. Put the value in the platform's store: GitHub environment secrets, server file with
   mode 600, or a secret manager.
3. Prefer short-lived identity (OIDC) to stored cloud keys in CI.
4. Document owner and rotation steps. Support two valid keys during rotation.
5. Scan before commit and in CI.

## If leaked
Rotate, check access logs, remove from current files, then ask before rewriting history.

## Output
Configuration that starts safely and fails clearly when something is missing.

## Checklist
- [ ] `git diff --staged` has no key, token, dump or certificate
- [ ] Startup errors name the variable, not its value
- [ ] Production secrets are unreachable from pull request builds

## Avoid
- Default secrets that work in production
- Sharing one key across environments
