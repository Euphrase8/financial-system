# Engineering standard

## Principles
- Choose the simplest maintainable design that meets current needs.
- Modular monolith first. Separate services need a measured reason and an ADR.
- High cohesion, low coupling, one direction of dependency, explicit data ownership.
- Add an abstraction at the third real use, not the first.
- Approved scope only. Suggest extra ideas in the report; do not build them.

## Code
- Functions do one thing. Names state intent. Comments explain why, not what.
- Aim for files under 200 lines. Review any file over 300 for a split by
  responsibility. Do not create one-line wrapper files to meet a number.
- Handle every error, or return it with context. Never swallow one.
- No dead code, commented-out code, placeholder handlers or buttons that do nothing.
- No hardcoded currency, time zone, locale, URL or credential.

## Dependencies
Before adding one, check the language, the standard library and what is already
installed. Add it only when it is maintained, licensed for the use and clearly
better than a small amount of local code. New frameworks, languages and
databases need approval.

## Definition of done
1. The behavior works through the real interface, API and database.
2. Loading, empty, error, denied and success states are handled.
3. Authorization is enforced on the server and tested.
4. Formatter, linter, type check, tests and build were run on the change.
5. The diff was reviewed and contains nothing unrelated.
6. Docs and `DEVELOPMENT_PROGRESS.md` match the result.

If a check could not run, say which one and why. Never hide or weaken a failing test.
