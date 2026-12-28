# Loading and feedback states

## When
Any request, background job or data view. Project choices in `PROJECT_PROFILE.md` win.

## Choose
| Situation | Feedback |
| --- | --- |
| First load of page or table | Skeleton with the final layout's shape |
| Refetch, filter or page change | Keep current content, dim slightly |
| Form or button action | The button itself: "Saving", then "Saved". See `shared-components` |
| Upload, import, export | Real progress; cancel if possible |
| Long background job | Start message, status in place, notify when done |
| Reversible toggle | Optimistic, with rollback |
| Payment, approval, delete | Never optimistic; wait for the server |

## Rules
- Delay indicators about 200ms so fast responses do not flash.
- No full-page loader after the app shell has rendered.
- Never animate when nothing is running, and never invent a percentage.
- Errors appear where the failure happened, with retry and kept input.
- Toasts are for results away from view. Do not toast what the screen already shows.
  Their look and motion are in `motion-design`.

## Empty states
An empty area is a state, not a blank. Show `EmptyState`: one flat illustration, a short title, an
optional line of help, and the action that fills it. Look rules are in `standards/design-system.md`.
- Pick the art that matches the data: `directory` people, `document` files, `leave`/`meeting`
  calendar, `task` to-dos, `reminder`, `announcement`, `recognition`, `activity`, `search` for no
  matches, `generic` otherwise.
- "No rows yet" and "no matches" are different: the first offers the action that creates a row, the
  second offers to clear the filters. Never show "Add" when a filter hid everything.
- `compact` in cards and side panels. The illustration is `aria-hidden`; the title carries meaning.
- `DataTable` renders it from `emptyTitle`, `emptyArt`, `emptyDescription` and `emptyAction`.

## Loading animations
- Skeleton shaped like the final content, never a centered spinner on an empty page.
- Entrances are brief and run once, with `motion-safe:`; reduced motion shows the final frame.
  Keep the keys in `index.css` (`--animate-rise`, `--animate-enter`, `--animate-sweep`).
- `SuccessCheck` draws a ring then a tick for a finished action; pair it with text that states
  the result. A measured job uses `Progress`; never invent a percentage.

## Components
`EmptyState`, `ErrorState`, `LoadingState` in `components/shared/States.tsx`;
`EmptyIllustration` beside them; `Skeleton`, `Progress` in `components/ui`; `SuccessCheck` in
`components/motion`. Reuse these; do not hand-roll a state.

## Workflow
1. List the view's states: loading, refreshing, empty, no matches, error, denied, ready.
2. Build each with shared components.
3. Force each one: slow network, offline, 403, 500, no rows.
4. Announce changes with `role="status"` or `role="alert"`.

## Output
Every state reachable and checked.

## Checklist
- [ ] No layout shift when data arrives
- [ ] Reduced motion stops shimmer
- [ ] Double clicks cannot submit twice

## Avoid
- A spinner in the middle of an empty page
- "Something went wrong" with no next step
