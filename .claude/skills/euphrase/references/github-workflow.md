# GitHub workflow

## When
Work moves beyond the local working tree, or a repository is set up.

## Rules
- Never push to `main` or `master`, force push, merge, deploy or rewrite shared history
  without explicit authorization for that action.
- One purpose per branch and pull request. Short kebab-case branch names.
- Never discard or overwrite someone else's work. Inspect before resolving conflicts.
- No AI attribution in titles, descriptions, commits or comments.

## Workflow
1. Check `git status`, branch and `git remote -v`. Run `git fetch` and compare with upstream.
2. Branch from the current default branch.
3. Commit with `git-commits`.
4. Review the full diff, then push the branch and confirm the upstream state.
5. Open a pull request from `templates/github/pull_request_template.md`: what, why, how
   verified, risk. Add screenshots for interface changes.
6. Wait for checks. Fix causes, not symptoms. Merge only when authorized.

## Repository setup
- Private by default, `.gitignore`, README, CI and dependency updates.
- Protect the default branch: required checks and review, no force push.
- Secret scanning where the plan supports it. Environments with approval for production.
- Tag releases `vMAJOR.MINOR.PATCH` with human-written notes.

## Output
A focused, reviewable pull request or a configured repository.

## Checklist
- [ ] Diff contains only intended files
- [ ] Verification claims are true
- [ ] Remote and branch were confirmed before pushing

## Avoid
- Huge mixed pull requests
- Closing issues because a commit exists
