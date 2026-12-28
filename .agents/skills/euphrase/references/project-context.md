# Project context

## When
First change in an existing project during a session.

## Rules
- Read the project's own instructions first; they outrank personal defaults.
- Preserve its stack, structure and design unless asked to change them.
- Existing code is evidence, not proof of good practice. Follow the convention,
  flag the weakness, do not fix unrelated things.

## Workflow
1. Read `AGENTS.md`, `CLAUDE.md`, `README.md`, `PROJECT_PROFILE.md` and
   `DEVELOPMENT_PROGRESS.md` where present.
2. Check `git status`, the branch and recent commits. Leave others' uncommitted work alone.
3. Read manifests and scripts for the real commands.
4. Search for the feature's route, handler, table and component by name.
5. Trace one similar feature end to end and copy its shape.
6. State what will change and what will be reused.

## Output
A few lines: structure, pattern to follow, files to touch, risks.

## Checklist
- [ ] Real test, lint and build commands are known
- [ ] A similar feature was found, or confirmed absent
- [ ] Code is actually wired in, not a dead duplicate

## Avoid
- Reading the whole repository
- Trusting status documents over the code
