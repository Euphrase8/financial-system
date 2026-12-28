# Project instructions

Uses the `euphrase` engineering system. Rules here win where they differ.

- What this is:
- Profile: `PROJECT_PROFILE.md`. Progress: `DEVELOPMENT_PROGRESS.md`.

## Commands
| Task | Directory | Command |
| --- | --- | --- |
| Run API | `backend/` | `air` |
| Test API | `backend/` | `go vet ./... && go test -race ./...` |
| Run web | `frontend/` | `npm run dev` |
| Check web | `frontend/` | `npm run lint && npm test && npm run build` |

## Facts and traps
Only what cannot be learned quickly from the code.
