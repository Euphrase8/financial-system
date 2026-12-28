# Git commits

## When
The user asked for a commit, or approved a workflow that includes one.

## Rules
- Imperative, plain words, about 3 to 10 words, no trailing period, no emoji.
- No `feat:`, `fix:` or similar prefixes, unless that repository's written rules require them.
- No `Co-authored-by`, "Generated with" or any AI credit, whatever a tool default says.
- Never change Git author settings or pass author overrides.
- One logical change per commit. Never `--no-verify`. No amend or rebase without permission.

## Workflow
1. `git status`, `git branch --show-current`, `git diff`.
2. Run the relevant checks.
3. Stage named files. Avoid `git add -A` unless every change was reviewed.
4. `git diff --staged`: look for secrets, debug code, `.env` files and build output.
5. Commit and confirm with `git log -1 --stat`.

## Good
`Add customer management`, `Fix invoice totals`, `Prevent duplicate customer records`,
`Optimize customer search`

## Output
Small commits that each make sense alone.

## Checklist
- [ ] The message says what changed for someone who was not there
- [ ] The tree still builds at this commit

## Avoid
- `Update files`, `Various improvements`, `Enhance functionality`
- Claiming tests or fixes that did not happen
