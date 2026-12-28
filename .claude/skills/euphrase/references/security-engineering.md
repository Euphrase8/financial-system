# Security engineering

## When
Work touching access, personal or financial data, files, public endpoints or integrations.

## Rules
- `standards/security.md` applies in full. This skill is the working method.
- A control exists only when a test proves the attack fails.

## Workflow
1. List assets, actors, entry points and trust boundaries for the feature.
2. Ask for each: can someone read, change or approve what they should not? Replay it?
   Exhaust it? Escalate? Deny having done it?
3. Design the control on the server. Prefer a central middleware or service over copies.
4. Write the abuse tests: no session, wrong role, other tenant, other user's ID, changed
   price or owner fields, oversized input, repeated request.
5. Check logs, errors and responses for leaked data.
6. Run `govulncheck ./...`, `npm audit --omit=dev` and a secret scan.
7. Complete `checklists/security-review.md`.

## Output
Controls, abuse tests and a list of remaining risks with severity.

## Checklist
- [ ] Object-level authorization is tested on every ID parameter
- [ ] Writes ignore or reject owner, role, tenant and price fields from clients
- [ ] Webhooks verify signature and timestamp
- [ ] Findings state a real failure scenario

## Avoid
- Custom cryptography
- Fixing one endpoint when the same flaw exists in its siblings
- Testing systems without the owner's authorization
