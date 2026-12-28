# Design system

## When
Setting up a new interface, applying a brand, adding dark mode, or fixing inconsistent styling.

## Rules
- `standards/design-system.md` is the authority for values and restrictions.
- Tokens are defined once, in the global Tailwind stylesheet. Components use semantic names.
- The brand changes the accent, font and logo. It does not change structure or status meaning.
- Add a token only when a value repeats with the same meaning.

## Workflow
1. Read the brand section of `PROJECT_PROFILE.md`.
2. Start from `templates/frontend/src/index.css`, or map onto the project's existing tokens.
3. Set accent, accent hover and accent foreground. Check 4.5:1 for text and 3:1 for controls.
   The frontend template has seven checked colors, three button styles and three corner styles:
   set `data-accent`, `data-buttons` and `data-corners` on `<html>`.
4. Check every status tone on every surface, in each supported theme.
5. Build one real screen with a table, form and dialog to prove the tokens.

## Output
Token stylesheet and one verified reference screen.

## Checklist
- [ ] No raw hex or palette class in components
- [ ] Focus, hover, active, disabled and invalid states exist
- [ ] Contrast was measured, not judged by eye

## Avoid
- A token for every component
- Using the accent for large surfaces or for status
- Giving every product the same blue, or choosing a color without asking
