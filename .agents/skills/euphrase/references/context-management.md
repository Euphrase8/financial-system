# Context management

## When
Resuming, finishing a milestone, handing over, or when a conversation is long.

## Where things live
| Information | Place |
| --- | --- |
| Approved requirements and design | `PROJECT_PROFILE.md` |
| Current state and next task | `DEVELOPMENT_PROGRESS.md` |
| Significant decisions | `docs/decisions/` |
| Agent commands and traps | `AGENTS.md` |
| Personal standards | This system, through `update-standards` |

## Rules
- Files are the memory. Anything only in the conversation is lost.
- Record decisions with reasons, and facts with how they were verified.
- Keep the progress file to about one screen. Replace old status; Git has the history.
- Never store credentials or personal data.

## Workflow
1. Resume: read profile and progress, check Git state, confirm the next task still applies.
2. Work in focused sessions with one goal.
3. Checkpoint: done, pending, decisions, issues, verification, next exact task.
4. Hand over: mention uncommitted work, failing checks and running processes.

## Output
A progress file that lets someone continue without the conversation.

## Checklist
- [ ] The next task is specific enough to start at once
- [ ] Claims match the code and test results

## Avoid
- Diary entries
- Several competing status files
