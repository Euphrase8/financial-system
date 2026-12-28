# Frontend engineering

## When
Creating a frontend, adding a feature module, or splitting oversized pages.

## Structure
```
src/
  app/            providers, router, error boundary
  layouts/        application shells
  components/ui/      primitives
  components/shared/  composed, domain-free
  features/<domain>/  api.ts, types.ts, hooks, components, pages
  lib/            api client, formatting, class names
  config/  types/
```
Features may import from `components`, `lib` and `config`. They do not import
each other's internals.

## Rules
- Pages compose; hooks fetch; components present. No fetch calls inside presentational components.
- Server data stays in TanStack Query. Do not copy it into a store.
- Filters, sorting, page and tab live in the URL so links and Back work.
- Lazy-load routes. Give each route an error boundary.
- All requests go through one typed client that handles auth expiry, timeouts and the error shape.

## Workflow
1. Start from `templates/frontend/` for a new app, or copy the nearest feature.
2. Define types from the verified API contract.
3. Write `api.ts` and query hooks with stable keys such as `['customers', params]`.
4. Build the page from shared components with all states.
5. After a mutation, invalidate only the affected keys.
6. Test behavior, then run lint, types, tests and build.

## Output
A feature folder that can be understood, tested and removed on its own.

## Checklist
- [ ] Route file is light; no file mixes fetching, rules and markup
- [ ] Session expiry and offline are handled once, centrally
- [ ] No new global state without a reason

## Avoid
- `useEffect` for data that can be derived or queried
- A shared `utils.ts` that collects unrelated functions
