# Project planning

## When
Requirements are approved and the work needs more than one sitting or module.

## Rules
- Each phase ends in something usable from interface to database.
- Order by dependency, then by risk, then by business value.
- Name tasks with a verb and an outcome: `Add customer import`. One task per focused block.
- Acceptance criteria are observable behavior, not "code written".

## Workflow
1. List modules, the data each owns and what each depends on.
2. Put foundations first: project skeleton, authentication, roles, layout, audit.
3. Split into phases of three to eight tasks.
4. For each task state the outcome, affected modules, permissions, tests and acceptance.
5. Record significant choices with `templates/development/ADR.md`.
6. Show the plan, get approval, then create `DEVELOPMENT_PROGRESS.md`.

## Output
A phased plan and an initial `DEVELOPMENT_PROGRESS.md`.

## Checklist
- [ ] No task depends on a later phase
- [ ] Security work is inside each phase, not left to the end
- [ ] Every task has acceptance criteria
- [ ] Out-of-scope items are listed

## Avoid
- A "backend phase" followed by a "frontend phase", which delays the first real test
- Date estimates with no basis
