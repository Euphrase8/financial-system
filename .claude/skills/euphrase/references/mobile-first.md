# Mobile-first

## When
Any interface work.

## Rules
- Unprefixed Tailwind classes are the phone layout; `sm:` to `2xl:` enhance it.
- Touch targets are 44px where practical and never under 24px.
- Inputs use at least 16px text on phones so iOS does not zoom.
- Every important action works without hover.
- The page never scrolls sideways. Only a labelled table region may.

## Workflow
1. Decide what must be visible at 360px. Move the rest into expansion or a detail view.
2. Navigation: drawer on phones and tablets, sidebar from `lg:`.
3. Tables: priority columns with expandable rows, or a contained scroll area.
4. Dialogs: open from the top at every size, clear of the on-screen keyboard.
5. Toolbars: search stays, filters collapse behind one control showing the active count.
6. Use `min-w-0`, `truncate` and wrapping so long text cannot break the layout.
7. Test 360x800, 768x1024, 1280x800 and 1536x960, plus 200% zoom.

## Output
One layout that adapts, with Playwright coverage for phone and desktop on key flows.

## Checklist
- [ ] `document.documentElement.scrollWidth` equals the viewport width
- [ ] The on-screen keyboard does not cover the active field or submit button
- [ ] Safe-area insets are respected on fixed bars

## Avoid
- Hiding information on phones with no other way to reach it
- Separate mobile and desktop copies of the same component
