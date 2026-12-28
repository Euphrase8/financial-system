# Accessibility

## When
Any interactive interface, and before every release.

## Rules
- Native elements first: `button`, `a`, `label`, `table`, `dialog` behavior through Radix.
- Everything works by keyboard, with visible focus that is never hidden behind a sticky bar.
- Icon-only controls have a name. Decorative icons are `aria-hidden`.
- Contrast is 4.5:1 for text and 3:1 for controls and focus.
- Color is never the only signal.
- Respect `prefers-reduced-motion`. Set `lang` on the page, including for Swahili.

## Workflow
1. Check headings and landmarks: one `h1`, `nav`, `main`.
2. Go through the task using only Tab, Shift+Tab, Enter, Space, Escape and arrows.
3. Open and close each overlay: focus enters, stays, and returns.
4. Run axe through Playwright on key pages.
5. Read the page with a screen reader for the main flow.
6. Zoom to 200% and 400%.

## Output
Fixed issues, plus an automated check in the test suite.

## Checklist
- [ ] Errors are announced and linked to fields
- [ ] Targets are at least 24px; 44px on touch where practical
- [ ] Dragging has a non-drag alternative
- [ ] Session timeouts warn the user

## Avoid
- ARIA that repeats or contradicts native meaning
- Treating a passing automated scan as full compliance
