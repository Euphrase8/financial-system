# Design preview

## When
Someone wants to see the designs, or a choice is easier by looking than by reading.

## Rules
- The gallery is built from the same templates that applications receive, so it shows exactly
  what will be built. Never draw a separate mock-up of something it already shows.
- It uses sample data, sends nothing, and is never deployed or copied into a product.
- It runs from its own folder, `~/.euphrase/preview`. Nothing is installed in the project.

## Open it
`node <skill>/templates/tools/preview.mjs` where `<skill>` is the folder that holds the entry
`SKILL.md`. Needs Node 20.19 or later, and the internet the first time.

- Run it in the background; it serves `http://localhost:5181` until stopped.
- `--no-open` when the platform has its own browser pane. `--port 5190` when the port is busy.
- Running it again while open refreshes the files and keeps the same page.
- `--check` runs types, lint, tests and the build instead. Use it after changing a template.

## Where things are
| To see | Path |
| --- | --- |
| Every design live on one page, with buttons, toasts and dialog to try | `/` |
| Sign-in layouts | `/auth/split/sign-in`, or `card`, `spotlight`, `immersive` |
| Sidebars with the analytics home | `/app/classic`, `/app/rail`, `/app/floating` |
| Table, filters, views, import and export | `/app/classic/sales/orders` |
| Buttons, and inputs with color and corner choices | `/buttons`, `/inputs` |
| Loading, empty and failed states | `/states` |
| Record page, invoice lines, printed invoice | `/app/classic/finance/invoices/1042`, `/new`, `/1042/print` |
| Step-by-step form | `/app/classic/people/new-employee` |
| Approvals, board, calendar | `/app/classic/work/approvals`, `/tasks`, `/calendar` |
| Organization, users, roles, audit log | `/app/classic/settings` |
| Landing page with motion on scroll | `/landing` |
| Not found, no access, offline, error, maintenance | `/system/not-found` |

## Workflow
1. Start it, or use the one already open.
2. Go straight to the path that answers the question. Show two or three options, not all.
3. Record what was chosen in `PROJECT_PROFILE.md`.

## Output
The open page and its address, or the choice that was made.

## Checklist
- [ ] The page was seen working before it was called ready
- [ ] A changed or new template also appears in the gallery, under `templates/preview/`

## Avoid
- Copying files from `templates/preview/` into a product
