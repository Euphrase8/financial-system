# Testing and QA

## When
Any change in behavior. Bug fixes start with a failing test.

## Choose the level
| Risk | Test |
| --- | --- |
| Rules, calculation, state change | Go table test or Vitest |
| Component behavior | React Testing Library, by role and name |
| Query, constraint, transaction | Integration test on real PostgreSQL |
| Endpoint, permission, tenant | Request through the real router and database |
| Critical journey | Playwright: login, main create flow, approval, payment |
| Migration | Up, down, up in CI |

## Rules
- Test behavior a user or caller sees, not internals.
- Do not mock the database for repository tests or the rule under test.
- Tests are independent, run in any order, and use fixed time and data.
- No sleeps; wait for a condition. A flaky test is a defect.
- Never delete, skip or loosen a test to get a pass without saying so.

## Workflow
1. List cases: success, invalid, empty, boundary, unauthenticated, forbidden, other
   tenant, duplicate, concurrent, dependency failure.
2. Write the smallest test that would fail without the change, and see it fail.
3. Run the targeted test, then the module, then the wider suite.
4. Check the interface by hand at phone and desktop widths.
5. Report commands, results and anything not run.

## Output
Tests with the change, and a truthful result summary.

## Checklist
- [ ] The new test fails without the fix
- [ ] Permission and tenant denials are covered
- [ ] Expired session and network failure were tried
- [ ] `go test -race ./...` is clean

## Avoid
- Coverage targets met by tests that assert nothing
- Large snapshots
