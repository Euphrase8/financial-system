# Model optimizer

## When
The platform lets the user or agent choose a model or effort, and the choice matters.

## Choose
| Level | Work |
| --- | --- |
| Efficient | Formatting, documentation, renames, repetitive edits, small component changes |
| Standard | Ordinary features, clear bugs, tests |
| Strongest, high effort | Architecture, hard debugging, authentication, authorization, tenant isolation, migrations, concurrency, performance investigation, production changes |

## Rules
- Risk decides before size. A one-line permission change is strongest-level work.
- Quality comes first. Use a cheaper model only when the result would be equally good.
- Check the platform's current model list; names and limits change.
- Never say the model was switched unless the platform did it. If it cannot switch, recommend
  it in one line and continue.

## Workflow
1. Classify the task by consequence of being wrong, then by difficulty.
2. Use the platform's own control, or recommend the setting.
3. Raise the level after two failed attempts with evidence, not more retries.
4. Verify efficient-model output with tests and a diff review.

## Output
A suitable choice, mentioned only when it affects the user.

## Checklist
- [ ] Security and data work is not on the cheapest option
- [ ] No claim about a capability that was not confirmed

## Avoid
- The strongest model for a typo
- Several agents doing overlapping work
