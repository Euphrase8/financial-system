# Phase development

## When
Implementing an approved phase or a large feature.

## Rules
- One slice at a time: migration, domain logic, API, interface, tests.
- Do not start a new slice on top of a failing one.
- Stay inside the approved scope; note other ideas for later.

## Workflow
1. Read `PROJECT_PROFILE.md`, `DEVELOPMENT_PROGRESS.md` and the task.
2. Find existing modules and components to reuse.
3. State the short plan, including permissions and data scope.
4. Build the slice end to end.
5. Run targeted tests, then lint, types and build.
6. Try it in the running app at mobile and desktop widths.
7. Review the diff with `code-review`.
8. Update `DEVELOPMENT_PROGRESS.md`: phase, done, pending, decisions, known
   issues, verification results, next task.

## Output
A working slice, test evidence and an updated progress file.

## Checklist
- [ ] Acceptance criteria were demonstrated, not assumed
- [ ] Denied and failure paths were tried
- [ ] Progress file names the next exact task

## Avoid
- Marking work complete because the code exists or the build passes
- Mock data left behind in a finished slice
