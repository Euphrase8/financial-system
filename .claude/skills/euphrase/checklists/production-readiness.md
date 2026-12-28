# Production readiness

Mark each: passed with evidence, failed, not applicable with reason, or not checked.

## Design
- [ ] `design-review.md` complete on key screens

## Frontend
- [ ] Lint, types, tests and production build pass
- [ ] Critical journeys pass in Playwright on phone and desktop
- [ ] No console errors; bundle size is known
- [ ] Session expiry, offline and server error are handled

## Backend
- [ ] `go vet`, race tests and integration tests on PostgreSQL pass
- [ ] Contract matches the implementation
- [ ] Timeouts, body limits, pagination caps and graceful shutdown work
- [ ] Slow queries were measured with realistic data

## Security
- [ ] `security-review.md` complete with no open critical or high item
- [ ] Production secrets are separate and stored safely
- [ ] No default or demo account exists

## Operations
- [ ] Deploy is reproducible from a clean checkout
- [ ] Migrations were rehearsed on a copy of real-sized data
- [ ] Health, logs, metrics and alerts work, and a test alert arrived
- [ ] A backup was restored and the result checked
- [ ] Rollback was performed in staging
- [ ] Runbook is complete

## Quality
- [ ] No unresolved critical defect
- [ ] Known limitations and accepted risks are written, with the owner's name

Verdict: ready, ready with accepted risks, or not ready.
