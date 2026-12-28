# Enterprise UI and UX

## When
Any new or changed working screen. Use `auth-experience` for sign-in and recovery pages and
`premium-sites` for marketing pages.

## Rules
- Read `standards/design-system.md` first.
- Design for the user's main task: what they look for, decide and do.
- One primary action per view. Rare actions go in a menu. Destructive ones are separated.
- Structure with alignment, spacing and 1px dividers before any container.
- Home pages and dashboards follow `analytics-dashboards`.

## Workflow
1. Write the screen's job in one sentence, with its data and actions.
2. Choose the pattern: list, detail, form, settings hub, queue or dashboard.
3. Lay out the mobile version first, then use extra width for useful content.
4. Page frame: title and primary action in one row, then toolbar, content, footer totals.
5. Define loading, empty, no-results, error and no-access states.
6. Remove pass: delete each label, line, icon and color that loses nothing when gone.
7. Look at the running screen at 360, 768, 1280 and 1536 wide and correct it.

## Frame rules
- No visible scrollbars. Content still scrolls by wheel, touch and keyboard. Regions that can be
  cut off use `scroll-x` or `scroll-y`, which fade the edge so people see there is more.
- Dialogs open from the top of the screen, never the center.

## Patterns
- **Application frame**: `templates/frontend/src/components/shell/AppShell.tsx` with the sidebar
  the user chose. All three read one `areas` list and share one phone drawer.
  - `classic`: 240px, areas open to show pages, folds to icons. The default.
  - `rail`: icon rail with the open area's pages beside it. For many modules.
  - `floating`: dark brand panel. For customer-facing products.
- **Complicated products stay simple**: seven or fewer areas, two levels, one area open at a time,
  and a page finder on Ctrl K. Further depth goes in tabs or a detail page, never a third level.
- **Record pages, approvals, boards, calendars, documents and system pages**: see `work-views`.

## Output
A working screen checked at four widths.

## Checklist
- [ ] The main task is obvious within a few seconds
- [ ] Everything visible has a purpose and works
- [ ] No rule under "Never" in the design standard is broken
- [ ] Long names, large numbers and zero records look right

## Avoid
- Four metric cards above a chart as the automatic dashboard
- Explaining the interface with paragraphs
