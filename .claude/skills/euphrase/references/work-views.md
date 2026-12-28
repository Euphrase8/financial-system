# Work views

## When
The task is bigger than a list or a form. Plain lists follow `data-tables`.

## Choose the view
| People need to | View | Template in `templates/frontend/src/components/` |
| --- | --- | --- |
| Understand and act on one record | Record page | `record/RecordLayout.tsx` |
| Say yes or no, one after another | Approval queue | `work/ApprovalQueue.tsx` |
| Move work through three to six stages | Board | `work/Board.tsx` |
| Plan by day and hour | Calendar | `work/EventCalendar.tsx` |
| Know what changed while away | Notifications | `work/NotificationCenter.tsx` |
| Hand over paper or a PDF | Document | `system/PrintDocument.tsx` |

Offer a table beside a board or calendar when people also search and total the same records.

## Rules
- **Record**: name and status, two to four key facts, one primary action. Tabs hold lines,
  activity, comments and files, and the open tab is in the address. Details stay at the side.
- **Activity** comes from the audit log, newest first, and shows old and new values in words.
- **Approvals**: everything needed to decide is in view. Rejecting needs a reason that the requester
  sees. The next item opens by itself. The API refuses people approving their own request.
- **Board**: dragging is extra; each card's menu moves it by touch and keyboard. Move at once,
  save, and put the card back with a message when saving fails. The server checks allowed moves.
- **Calendar**: one color per kind, at most four, never the only sign. Pass the business time zone.
  Load only the days reported by `onRangeChange`.
- **Notifications**: only what this person must act on or asked to know. Each opens the exact place.
  Opening it marks it read.
- **Documents**: A4, black on white in any theme, total last and largest, table head repeated on
  every page. Build PDFs that are emailed on the server from the same data.
- **System pages**: `system/SystemPage.tsx` says what happened and gives one way forward. No-access
  offers a request. An error shows a reference that finds it in the logs. Never blame the person.
- `ConnectionBar` is rendered once above the frame and keeps the open page readable offline.

## Workflow
1. Read the choices in `PROJECT_PROFILE.md`. Build only the views it names.
2. Write the one question the view answers and the action that follows it.
3. Wire the template to a scoped endpoint, then loading, empty, error and no-access states.
4. Check by keyboard, at 360px, in dark theme, and on paper when it is printed.

## Output
A view on a real endpoint, with tests for its main action and its refusal.

## Checklist
- [ ] Refresh and Back return to the same record, tab or period
- [ ] Two people acting at once get a clear message, not a lost change
- [ ] Every drag has a keyboard and touch equivalent
- [ ] Times are right for someone in another time zone

## Avoid
- A board for work without real stages
- A notification for every event in the system
