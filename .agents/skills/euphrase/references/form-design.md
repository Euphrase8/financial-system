# Form design

## When
Any data entry.

## Rules
- Ask only for what is needed now. Choose defaults from context.
- Visible label above every field. A placeholder is an example, never the label.
- One column on phones; two only for short related fields on wide screens.
- Validate on blur and on submit, not while the first character is typed.
- Use the template pickers for dates, times and long lists, not the browser's own controls.
- The server validates again and returns field errors, shown beside their fields.
- Never lose input on an error. Warn before leaving with unsaved changes.

## Longer forms
Templates are in `templates/frontend/src/components/forms/`.
- `Wizard`: three to six steps for rare tasks such as a new employee. Each step checks itself, going
  back loses nothing, and the last step shows every answer. Daily work gets one page with sections.
- `LineItems`: invoices and orders. Enter adds a line, choosing an item fills its price, and totals
  are exact. The server calculates them again and its result wins.
- `UnsavedChanges` on every form that takes more than a minute. `SaveBar` on settings pages.
- Files upload as soon as they are chosen, with measured progress, cancel and retry. The server
  checks type and size again and stores them outside the public folder.

## Workflow
1. Group fields by the user's order of thought, separated by space or a thin line.
2. Define a zod schema that matches the API limits.
3. Use correct `type`, `inputMode` and `autocomplete`. Allow paste everywhere.
4. Submit: the button shows inline loading and blocks repeats. Use an idempotency key for payments and orders.
5. On failure, focus the first invalid field. Put general errors above the actions.
6. On success, go to the record or close, with one short toast.
7. Short forms use a dialog or drawer; long ones use a page with sticky actions on phones.

## Output
A working form with client and server validation and tests for both.

## Checklist
- [ ] Errors use `aria-invalid` and `aria-describedby`
- [ ] Enter submits; tab order follows sight order
- [ ] Money, phone and dates follow the project locale

## Avoid
- Disabled submit with no explanation
- Clearing the form after a server error
