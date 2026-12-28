# Design revamp

## When
The application works and its look or feel must improve. A new application uses `project-onboarding`.

## Rules
- Behavior stays: routes, API calls, permissions, validation, saved data and shortcuts. A bug or
  a missing feature found on the way is reported, not slipped in.
- Keep the project's framework, language and libraries. React with Tailwind receives the templates.
  Any other stack receives the same tokens, rules and behavior, written its own way.
- Revamp only the part that was named. One component or page follows `change-request`: no plan to
  approve, no branch question, the table below and the result.
- Replace, do not stack. When a slice is done, its old component and styles are gone.
- Keep the product's logo, main color and wording unless told otherwise.

## Find what to replace
| Found | Becomes |
| --- | --- |
| Many button styles, or no loading state | `ui/Button`, `ui/ActionButton` |
| Browser select, date or time controls | `ui/Select`, `ui/DatePicker` |
| Hand-made table, or cards used as rows | `shared/DataTable` |
| Dialogs in the center, or browser `alert` and `confirm` | `ui/Dialog`, `ui/toast` |
| Colored status pills | `shared/StatusText` |
| Spinner over the page, or blank while loading | `ui/Skeleton`, `shared/States` |
| Crowded or three-level navigation | `shell/AppShell` |
| Number boxes above a chart | `charts/Dashboard` |
| Long form on one page without sections | `forms/Wizard` or sections, `forms/UnsavedChanges` |
| Hex colors and one-off sizes in components | Tokens from `templates/frontend/src/index.css` |

Names are under `templates/frontend/src/components/`. `design-preview` shows each one working.

## Workflow
1. Run `node <skill>/templates/tools/scan.mjs <project>`. Start the app, run its tests and note what
   already fails.
2. Open each screen in scope at 360 and 1280 wide and keep the pictures as "before".
3. From the scan, note how many versions of each component exist, and where.
4. Ask for missing choices only, from groups 1, 2 and 5 of `templates/development/ONBOARDING.md`.
   Offer to open the preview so they choose by looking.
5. Show the plan: what each component becomes, the order and the risks. Wait for approval.
6. Work on a branch. Start with tokens and font, then buttons and inputs, the frame, then pages,
   the most used first.
7. Copy components with what they import. Existing files are never overwritten:
   `node <skill>/templates/tools/add.mjs DataTable Select --to <app>/src --dry-run`, then without
   `--dry-run`. It fits Tailwind 3 or 4 and React 18 or 19. Do what its "Next" list says.
   Solve clashes before importing it: shadcn uses `--accent` and `--muted` for backgrounds.
8. After each slice run type checks, lint and tests, use the screen, compare with "before", then commit.
9. Finish with `checklists/design-review.md` and remove unused styles, components and packages.

## Other stacks
- **Tailwind 3**: put the token values in its config. Replace newer utilities it does not have.
- **JavaScript**: keep it JavaScript; remove the types while copying.
- **A component library** such as MUI or Ant: set its theme to the tokens first. Replace a component
  only where the theme cannot reach the standard.
- **Server pages, Vue, Angular or mobile**: use the preview as the design to match.

## Output
Before and after pictures, what was replaced, what was removed, and checks with their results.

## Checklist
- [ ] Every action that worked before still works, with the same permissions
- [ ] One version of each component remains
- [ ] No raw colors or browser controls are left in the revamped part
- [ ] Phone, keyboard and dark theme work, when the product has one

## Avoid
- Restyling everything in one change that nobody can review
- Moving to another framework as part of a revamp
