# Change request

## When
Someone asks for a change in an application that already exists. Whole-product restyling uses
`design-revamp`; a feature with several modules uses `phase-development`.

## Rules
- A clear request is the approval. Start; do not ask for a plan, a profile or permission again.
- Ask one question, with a recommended answer, only when two readings give different results, or the
  change deletes data, alters a schema, touches money or access, or needs a new framework.
- Do all of what was asked and nothing else. Report other problems in one line each.
- Change the smallest place that gives the full result: a token before a component, a shared
  component before each page, an existing component before a new one.
- The data stays when the look changes: same API calls, permissions, validation and links.

## Size
| Size | Looks like | Do |
| --- | --- | --- |
| Small | One component or page | Say in one line how you read it, then do it |
| Medium | Several pages, or API and screen | List the steps in up to five lines, then continue |
| Large | New module, schema change or every page | Plan and wait for a yes |

## Fastest way to each result
| Request | Change |
| --- | --- |
| Color, corners or button style everywhere | Token values, or `data-accent`, `data-buttons`, `data-corners` on `<html>` |
| "Make this page look better" | Keep its data code. Rebuild the rest with the table in `design-revamp` |
| A list as board, calendar or queue | Same query; new view from `work-views`. A switch in the address keeps the list |
| Table filters, columns, views, export | Components in `data-tables`, parameters in the address |
| A field or rule | Migration, model, API check, form, list and export together |
| A new action | Permission, API, button with its states, refreshed data, history entry |
| Something is broken | Make it fail first in a test or by hand, then fix the cause |

## Workflow
1. Run `node <skill>/templates/tools/scan.mjs <project>`. It shows the stack, commands, screens and files in
   one page. Once per session is enough.
2. Read the instructions it lists, the named screen and what that imports. Stop reading there.
3. Load the one area skill that fits. Copy missing components with `add.mjs DataTable --to <app>/src --dry-run`,
   then without `--dry-run`. It fits them to the app's Tailwind, React and names, beside what is there.
   Do what its "Next" list says.
4. Make the change through every layer it touches, with loading, empty, failed and denied states.
5. Run types, lint and the related tests at the same time, and the whole suite once at the end.
6. Use the changed screen at 360 and 1280 wide: do the new action, and one that existed before.

## Output
Up to five lines: what changed, where to see it, what was checked, what was noticed.

## Checklist
- [ ] The result matches the words of the request, checked by using it
- [ ] What worked before on that screen still works
- [ ] Nothing outside the request changed

## Avoid
- Reading the whole project, or running onboarding, for a small change
- A second version of a component beside the old one
- "Done" for a change that was only compiled
