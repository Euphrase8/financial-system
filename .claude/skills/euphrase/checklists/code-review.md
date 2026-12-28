# Code review

- [ ] The change does what was asked and nothing unrelated
- [ ] Permission, tenant and record scope are enforced on the server
- [ ] Input is validated; queries are parameterized; errors are safe
- [ ] Edge cases: empty, maximum, duplicate, concurrent, repeated request
- [ ] Related writes share a transaction; no network call inside it
- [ ] No N+1, unbounded query or missing index
- [ ] API change is compatible, and frontend types match it
- [ ] Contexts, timers, subscriptions and goroutines are cleaned up
- [ ] Existing components and helpers were reused
- [ ] No `any`, ignored error, dead code or debug output
- [ ] Files stay focused; those over 300 lines were reconsidered
- [ ] Tests fail without the change and cover denial
- [ ] Migration works up, down and up
- [ ] No secret, client data or generated file in the diff
