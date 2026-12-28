# Production readiness

## When
Before a release, or before anyone says "done" or "production-ready".

## Rules
- Each item is passed with evidence, failed, not applicable with a reason, or not checked.
- Not checked is never reported as passed.
- A critical security or data-loss item blocks release.
- Only the owner accepts a known risk, and it is written down.

## Workflow
1. Open `checklists/production-readiness.md`.
2. Run the real commands and record results.
3. Walk the critical journeys on a production build with production-like configuration.
4. Run `checklists/security-review.md` and `checklists/design-review.md`.
5. Prove recovery: restore a backup and perform a rollback in staging.
6. List gaps by severity with the work needed.

## Output
Completed gate with evidence, blockers and a clear verdict.

## Checklist
- [ ] Build came from a clean checkout
- [ ] Restore was tested, not just backup
- [ ] Alerts reach a person
- [ ] Limitations are documented

## Avoid
- "Production-ready" based on a local demo
- Fixing the checklist instead of the product
