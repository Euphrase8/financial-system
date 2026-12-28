# React and TypeScript

## When
Any `.ts` or `.tsx` change.

## Rules
- `strict`, `noUncheckedIndexedAccess`, `noUnusedLocals` and `noUnusedParameters` are on.
- No `any`. Use `unknown` and narrow. `as` needs proof nearby.
- Model states as unions so impossible combinations cannot be written:
  `{ status: 'error'; error: ApiError } | { status: 'ready'; data: T }`.
- Parse untrusted data (URL parameters, storage, third parties) with zod.
- Compute derived values while rendering. Effects only synchronize with something outside React.
- Keys are stable IDs, never indexes for lists that change.
- Memoize after measuring, or to keep a dependency stable.

## Workflow
1. Write the types first: input, output, states.
2. Build the smallest component with explicit props. Extend native props for primitives.
3. Extract a hook when logic has its own state or is reused.
4. Clean up every subscription, timer and request. Pass `signal` to fetches.
5. Run the type check and tests.

## Output
Typed components with no suppressions.

## Checklist
- [ ] No `any`, `@ts-ignore` or disabled hook rule without a written reason
- [ ] Effects have complete dependencies and cleanup
- [ ] Buttons have `type`; controls have names

## Avoid
- Boolean prop piles; use a variant or composition
- Syncing props to state through an effect
