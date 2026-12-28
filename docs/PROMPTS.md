<img src="logo.svg" width="48" alt="">

# Prompts for the Code tab

## 1. First prompt
> Use the euphrase skill. Read AGENTS.md, PROJECT_PROFILE.md, DEVELOPMENT_PROGRESS.md and docs/00-overview.md. The direction and the plan are approved, so skip onboarding questions. First run `go mod tidy && go build ./...` in backend and the web checks, and fix anything that fails. Then build Module 01 from docs/modules/01-identity.md completely: Go, database, screens and tests. Test it in a browser at 390px and 1366px, tick its gate, update DEVELOPMENT_PROGRESS.md and commit locally. Then show me how to try it.

## 2. Each next module
> Continue with the next module in DEVELOPMENT_PROGRESS.md. Same rules: finish it, test it, tick its gate, update the progress file, commit locally.

## 3. Build everything without stopping
> Build modules 01 to 10 one after another without asking me between them. Do not start a module until every gate box of the one before it is ticked from a check you really ran. Commit locally after each. Stop only for something that needs my decision, a password or real SMS samples.

## 4. When something is wrong
> In [screen], I did [action] and saw [result]; I expected [result]. Write a failing test first, then fix it.

## 5. Real SMS samples, during Module 08
> Here are real messages with names and numbers changed. Add each one as a test case, then make the reader pass them all: [paste]
