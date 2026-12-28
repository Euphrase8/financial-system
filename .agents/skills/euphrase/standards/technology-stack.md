# Technology stack

Defaults for new applications. Existing projects keep their stack.

| Area | Default | Notes |
| --- | --- | --- |
| UI | React, TypeScript strict, Vite | Next.js only when server rendering or SEO is a real need |
| Styling | Tailwind CSS v4 | Keep v3 where a project already uses it |
| Primitives | Radix, `cva`, `clsx`, `tailwind-merge` | One component library per app |
| Icons | Lucide outline | |
| Server state | TanStack Query | |
| Forms | react-hook-form with zod | |
| Client state | React state, then Zustand | Only for state shared across distant screens |
| Routing | react-router | |
| API | Go, Gin | Standard `net/http` is fine for very small services |
| Data access | GORM | Raw SQL through GORM for reports; no `AutoMigrate` |
| Migrations | golang-migrate SQL files | |
| Logging | `log/slog`, JSON in production | |
| Database | PostgreSQL | |
| Jobs | PostgreSQL-backed queue or a scheduler | Redis only with a measured need |
| Frontend tests | Vitest, React Testing Library, Playwright | |
| Backend tests | `go test -race`, real PostgreSQL | |
| Local reload | Vite, Air | Air never runs in production |
| Delivery | Docker, GitHub Actions | |

Pin versions through lockfiles and `go.sum`. Check current release notes before
choosing a major version rather than relying on memory.

Any other language, framework, database or architectural dependency needs a
short justification and approval, recorded as an ADR.
