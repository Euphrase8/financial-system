# CI and CD

## When
New repository, missing checks, failing pipeline or deployment automation.

## Rules
- CI runs the same commands developers run.
- Fast checks first; frontend and backend in parallel; cancel superseded runs.
- `permissions: contents: read` by default. Add rights per job.
- Pin third-party actions to a full commit SHA. Never expose secrets to forked pull requests.
- Build once and promote the same artifact, tagged by commit SHA.
- Production deploys need an approved environment, one at a time, and can be rolled back.

## Workflow
1. Start from `templates/github/ci.yml` and fit it to the project's real scripts.
2. Backend: format check, `go vet`, race tests with a PostgreSQL service, `govulncheck`, build.
3. Frontend: `npm ci`, lint, type check, tests, build, `npm audit --omit=dev`.
4. Apply migrations from zero. Run Playwright against the built app for key flows.
5. Deploy: back up, migrate, release, health check, roll back on failure.
6. Make the checks required on the default branch.

## Output
A pipeline that fails for real problems and was seen to pass.

## Checklist
- [ ] Deliberate failure turns the run red
- [ ] No `continue-on-error` hiding a check
- [ ] Timeouts are set on jobs

## Avoid
- Retrying until a flaky test passes
- Editing servers by hand after an automated deploy
