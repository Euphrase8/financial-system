---
name: euphrase
description: Euphrase's personal engineering system. Use when the user calls euphrase, starts a new application, or asks to build, design, revamp, preview, review, secure, test or deploy software in React, TypeScript, Tailwind, Go or PostgreSQL to their standard. Also use to add or change a rule in their standards.
argument-hint: "[instruction]"
---

# Euphrase engineering system

Build real, secure, reliable software with exceptional design quality. Every
element serves a purpose, every interaction works, every architectural decision
is justified.

Treat the text after the skill name as the instruction. With no instruction, ask
what to build or change and offer: new application, feature, fix, revamp an
existing app, preview the designs, review, deploy, update standards.

## 1. Sync

If `.euphrase.json` beside this file has a `source` value, run this once per
session, then continue whatever it reports:

```
node "<source>/scripts/euphrase.mjs" sync --quiet
```

It pulls the latest standards at most once an hour. If it prints `updated`,
reread this file. If it cannot run, continue with the installed copy.

## 2. Precedence

1. The user's current instruction.
2. The project's own `AGENTS.md`, `CLAUDE.md` and `PROJECT_PROFILE.md`.
3. `PERSONAL_PROFILE.md` when present, then `standards/`.
4. The specialized skills.

Security rules are the exception: the stricter rule wins at every level. If a
project deliberately differs from these standards, keep the project's way and
mention it once. Never migrate a stack or restyle an app that was not asked for.

## 3. Route the request

| Request | Load first |
| --- | --- |
| New application | `project-onboarding`, then `project-planning`. No code before approval |
| Change a feature, the design or a view; fix something | `change-request`, then the one area skill. No onboarding |
| Large feature with several modules | `project-context`, `phase-development`, then the area skills |
| Revamp a whole product or module | `design-revamp` |
| See or compare the designs | `design-preview` |
| Screen or component | `enterprise-ui-ux`, plus the matching table, form or loading skill |
| Record page, approvals, board, calendar, document | `work-views` |
| Sign-in, sign-up, recovery or verification page | `auth-experience`, `motion-design`, plus `authentication` for the flow |
| Home page, dashboard, report or chart | `analytics-dashboards`, `enterprise-ui-ux` |
| Landing, marketing or company site | `premium-sites`, `motion-design` |
| Animation, toast or success moment | `motion-design` |
| API or backend work | `golang-engineering`, `api-design` |
| Schema or query | `postgresql`, plus `database-migrations` when the schema changes |
| Login, roles, tenants | `security-engineering`, plus the specific security skill |
| Review | `code-review` and the matching checklist |
| Release | `production-readiness`, `devops-deployment` |
| "Add this to my standards" | `update-standards` |

Load one to four skills, not the whole set, and read each file once per session. A skill named `x` in the index below
is the file `references/x.md`. Paths such as `standards/security.md`,
`checklists/` and `templates/` are relative to this file.

## 4. Always apply

- Read `standards/engineering.md` before writing code. Read
  `standards/design-system.md` before any interface work and
  `standards/security.md` before any work on data, access or endpoints.
- New applications use React, TypeScript, Tailwind CSS, Go and PostgreSQL.
- Everything is mobile-first. Work screens are flat, neutral and nearly text-free, with
  status as colored text. Brand pages (auth, onboarding, marketing) are expressive and
  animated. `standards/design-system.md` defines both. No emojis or fake metrics anywhere.
- The backend enforces every permission and data scope itself.
- Reuse existing components and modules before creating new ones.
- Test what you changed. Never say a check passed unless you ran it.
- Commit, push, merge, deploy and destructive actions follow `github-workflow`
  and need the user's authorization.

## 5. Finish

Report in a few bullets: what changed, what was verified and how, what remains.
Update `DEVELOPMENT_PROGRESS.md` when the project has one.

## Skill index

### Project
- `project-onboarding`: Guided questionnaire for a new application covering requirements, brand, loading states, data, security and deployment, saved to PROJECT_PROFILE.md. Use before any code when starting a new application or product.
- `project-planning`: Turn approved requirements into modules, dependencies, phases and acceptance criteria. Use after onboarding or before a feature that spans several modules.
- `phase-development`: Execute approved work in verified vertical slices with progress records another developer or agent can resume. Use for substantial features or any planned phase.
- `project-context`: Understand an existing repository quickly before changing it. Use at the start of work in any established project.
- `change-request`: Change a feature, the design or a view of an existing application quickly and exactly as asked. Use for requests such as add a filter, change this to a board, make this page look better, move, rename, remove or fix something.
- `documentation`: Write and maintain concise README, API, decision and runbook documents that match the code. Use when behavior, setup, architecture or operations change.

### Design and frontend
- `design-system`: Create or extend design tokens, theming and visual foundations for an application. Use when setting up an app's look, adding brand colors, dark mode or a token.
- `design-preview`: Open the live gallery of every design, component and page in this system. Use when asked to preview, show, see or compare the designs, or to let someone choose a layout, color or component by looking.
- `design-revamp`: Bring the screens and components of an existing application up to this design standard without changing what it does. Use when asked to revamp, redesign, modernize, restyle or clean up an app, page or component that already exists.
- `enterprise-ui-ux`: Design flat, minimal, professional business screens with clear hierarchy and little text. Use when creating, redesigning or reviewing any page, layout, navigation or dashboard.
- `auth-experience`: Design distinctive, animated sign-in, sign-up, recovery, verification and invitation pages using one of several professional layouts. Use when creating, redesigning or choosing the look of any authentication page.
- `motion-design`: Add purposeful, high-quality motion including entrances, step transitions, success animation, toasts and scroll-driven effects. Use when animating any interface or page, or when showing a result.
- `premium-sites`: Design and build high-end landing, marketing and company sites with a strong concept, refined type, real content and scroll-driven storytelling. Use when building or improving any public website or landing page.
- `mobile-first`: Build responsive layouts that start at phone size and gain capability on larger screens. Use for any layout, navigation, table, dialog or form that must work across devices.
- `frontend-engineering`: Structure React applications by feature with clear data access, state, routing and error handling. Use when building or reorganizing frontend modules.
- `react-typescript`: Write strict, typed, predictable React components and hooks. Use when writing or reviewing TSX, hooks, props, API types or rendering problems.
- `tailwind-standards`: Apply Tailwind CSS as the only styling method with tokens and reusable variants. Use when styling components, removing custom CSS or cleaning up class lists.
- `shared-components`: Maintain the shared component library and its contracts, such as Button, Input, Dialog, DataTable and StatusText. Use when adding, changing or looking for a reusable component.
- `data-tables`: Build enterprise data tables with server-side search, sort, filter, pagination, responsive columns and clear states. Use for any list of records.
- `analytics-dashboards`: Design professional charts, analytics and dashboard home pages on an exact grid, with honest figures and accessible colors. Use for any dashboard, home page, report, chart, graph, KPI or trend.
- `work-views`: Build record pages, approval queues, boards, calendars, notifications, printable documents and system pages. Use when people open one record, decide on requests, move work through stages, plan by date, or need an invoice, not-found or no-access page.
- `form-design`: Design accessible, validated, mobile-friendly forms with clear submission feedback. Use for create, edit, settings, login and multi-step forms.
- `loading-states`: Choose and implement loading, progress, success, error, empty and optimistic states. Use when an action or view depends on data or takes time.
- `settings-hub`: Build a settings or administration hub with one sidebar link, inner left navigation, divider and content area. Use for roles, permissions, organization, billing, integrations and account settings.
- `accessibility`: Meet WCAG 2.2 AA for keyboard, focus, names, contrast, forms, dialogs and motion. Use when building or reviewing interface components and pages.

### Backend and data
- `golang-engineering`: Write idiomatic, production-grade Go services with Gin, GORM, context, errors, concurrency and graceful shutdown. Use for any Go backend code.
- `modular-backend`: Organize a Go backend as a modular monolith with domain modules, clear ownership and layers. Use when adding a module, splitting a large package or deciding where code belongs.
- `api-design`: Design consistent REST endpoints, status codes, errors, pagination and typed contracts between Go and React. Use when adding or changing an endpoint.
- `postgresql`: Design PostgreSQL schemas, constraints, indexes and efficient queries. Use when modelling data, writing queries or investigating slow ones.
- `database-migrations`: Write and release safe, reversible, versioned PostgreSQL migrations without data loss or long locks. Use whenever a schema or existing data changes.
- `software-architecture`: Make and record architecture decisions about boundaries, data ownership, integrations and growth. Use for new systems, major features or proposals to add services or infrastructure.
- `performance-optimization`: Measure and improve frontend, API and database performance. Use when something is slow, before optimizing, or when setting performance targets.

### Security
- `security-engineering`: Threat-model and secure features, endpoints and dependencies following OWASP guidance. Use for sensitive features, public endpoints, uploads, integrations and security reviews.
- `authentication`: Implement login, sessions, password reset, invitations, MFA and account protection securely. Use when building or changing how users sign in.
- `roles-permissions`: Design and enforce roles, action permissions and record-level data scopes with safe assignment and audit. Use for RBAC, access requests, approvals or an admin roles screen.
- `multi-tenant-security`: Isolate organizations in shared databases, files, caches, jobs and exports. Use when an application serves more than one organization or branch-level boundaries matter.
- `audit-logging`: Record tamper-resistant history of sensitive actions with actor, change, time and result. Use for access changes, finance, approvals, exports and other accountable operations.
- `secrets-management`: Store, deliver, rotate and scan for credentials and environment configuration. Use when adding a key, setting up environments or after a suspected leak.

### Quality and operations
- `testing-qa`: Plan and write meaningful unit, component, integration, contract, end-to-end and permission tests. Use with every behavior change and bug fix.
- `code-review`: Review a diff for correctness, security, architecture, design and test quality with ranked, concrete findings. Use before committing, on pull requests or when asked to review code.
- `production-readiness`: Run the release quality gate across design, frontend, backend, security, quality and operations with evidence. Use before calling an application or major feature complete.
- `github-workflow`: Manage branches, pull requests, protection, issues and releases on GitHub safely. Use when branching, pushing, opening or merging pull requests, or setting up a repository.
- `git-commits`: Create focused commits with short, natural, human messages and no AI attribution. Use whenever staging or committing changes.
- `ci-cd`: Build GitHub Actions pipelines for linting, types, tests, security, builds and controlled deployment. Use when creating or fixing CI or release automation.
- `devops-deployment`: Prepare containers, environments, releases, monitoring, backups and rollback for production. Use when deploying, configuring servers or planning operations.
- `ssh-remote-development`: Set up secure key-based SSH access and repeatable remote development on authorized machines. Use when connecting to servers, configuring hosts or preparing a new computer.

### AI engineering
- `model-optimizer`: Match model strength and reasoning effort to task risk and complexity where the platform allows it. Use when choosing a model, splitting work between agents or controlling cost.
- `token-optimizer`: Reduce context and output cost through targeted reading, limited output and small edits without losing quality. Use in large repositories, long sessions or when usage matters.
- `context-management`: Preserve decisions and progress so work can resume in a new session or with another agent. Use at milestones, before ending a session, or when resuming work.
- `update-standards`: Add, change or remove a rule, design instruction, skill or template in the personal engineering system and sync it everywhere. Use when the user says to remember a standard, update their skill or add an ability.
