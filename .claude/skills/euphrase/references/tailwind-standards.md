# Tailwind standards

## When
Any styling work.

## Rules
- Tailwind utilities only. No component CSS files, CSS modules, CSS-in-JS or CDN stylesheets.
- One global stylesheet holds the Tailwind import, tokens and a few base rules.
- Use semantic tokens. An arbitrary value needs a reason; a repeated one becomes a token.
- Inline `style` only for true runtime values, such as a measured width.
- Never build class names from fragments: `text-${color}` is not generated. Map to whole classes.
- Variants use `cva`. Merge overrides with `cn()`.

## Workflow
1. Check whether a shared component already has the style.
2. Write phone classes first, then breakpoints, then states.
3. When the same class list appears a third time, extract a component, not an `@apply` rule.
4. Check dark mode if the project supports it.

## Output
Consistent markup with no new stylesheet.

## Checklist
- [ ] No raw colors and no new `.css` file
- [ ] Focus-visible styles are present
- [ ] The project's Tailwind major version syntax is used

## Avoid
- `!important` to win against another library; remove the conflict
- Adding a second component library to get one widget
