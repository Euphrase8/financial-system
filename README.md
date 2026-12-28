<img src="docs/logo.svg" width="48" alt="">

# Financial System

Track every account, plan spending, and see what is left on any date before you buy.

## Start in the Code tab
1. Open this folder in the Code tab.
2. Paste the first prompt from `docs/PROMPTS.md`.

## Needed on the computer
Go 1.26 or newer, Node 24, Docker, `psql`, [Air](https://github.com/air-verse/air), and golang-migrate:
`go install -tags postgres github.com/golang-migrate/migrate/v4/cmd/migrate@v4.19.1`

## Run it by hand
```
docker compose up -d db
cp backend/.env.example backend/.env
cd frontend && npm ci && npm run dev      # first terminal
cd backend && air                          # second terminal
```
Air reads `backend/.env` by itself. Set the database password there; the file is never committed.

An installed PostgreSQL works instead of Docker: create one database for the app and one for tests, and name
them in `DATABASE_URL` and `TEST_DATABASE_URL`. Where the ports 8080 or 5173 are taken, set `PORT` and
`ALLOWED_ORIGIN` in `backend/.env`, and `DEV_API` and `DEV_PORT` in `frontend/.env.local`.

## Folders
```
financial-System/
  AGENTS.md                 rules the Code tab follows
  PROJECT_PROFILE.md        decisions
  DEVELOPMENT_PROGRESS.md   what is done and what is next
  docs/                     the full plan, one file per module
  backend/
    cmd/api/                starts the server
    internal/platform/      config, database, middleware, responses
    internal/modules/       identity ledger planning wealth forecast dashboard statements capture
    migrations/             database schema and its test
  frontend/
    public/                 icons, manifest, service worker
    src/components/         buttons, dialogs, inputs, charts, motion
    src/features/           auth and install now; one folder per module later
  deploy/                   Docker, Caddy and the release runbook
```
