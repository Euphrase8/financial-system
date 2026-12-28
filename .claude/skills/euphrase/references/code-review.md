# Code review

## When
Before each commit of substance, and for any pull request.

## Rules
- Read the surrounding code, not only the changed lines.
- A finding needs a location, a concrete failure and a fix. Without a scenario it is a question.
- Rank: critical (security, data loss), high (wrong behavior), medium, low. Leave style to tools.
- Review only, unless asked to fix.

## Workflow
1. Understand the intent from the task or description.
2. Read the whole diff once. Flag unrelated changes and stray files.
3. Check in order: access and data safety, correctness and edge cases, concurrency and
   transactions, contract compatibility, errors, tests, performance, readability, design rules.
4. Look for what is missing: permission, migration, index, state, test, document.
5. Confirm each finding by tracing or running it.
6. Use `checklists/code-review.md`, and `checklists/design-review.md` for interfaces.

## Output
Ranked findings with file and line, then a verdict: ready, ready after fixes, or not ready.

## Checklist
- [ ] No secrets, debug output or generated clutter
- [ ] Existing helper or component was not duplicated
- [ ] Uncertain points are labelled as such

## Avoid
- A long list of preferences that hides the real defect
- Approving because tests pass
