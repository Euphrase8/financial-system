# Shared components

## When
A screen needs a control that exists, should exist, or is duplicated.

## Rules
- Search `components/ui` and `components/shared` before creating anything.
- Use Radix for behavior that is hard to make accessible: dialog, menu, select, tooltip, tabs.
- Domain-free: no API calls, permissions lookups or business words, except `PermissionGate`.
- Support ref, `className`, disabled and native props. Controls inside `FormField` get label, hint and error wiring.

## Library
| Group | Components | Contract to keep |
| --- | --- | --- |
| Actions | Button, ActionButton, IconButton, Menu | See Buttons below; IconButton requires `label` |
| Inputs | Input, Textarea, MoneyInput, PhoneInput, Select, MultiSelect, Checkbox, RadioGroup, Switch, DatePicker, DateRangePicker, TimePicker, DateTimePicker, SearchBar, FileUpload | Error state; see Pickers below; FileUpload shows progress, limits and retry |
| Form | FormField, Wizard, LineItems, UnsavedChanges, SaveBar | Connects label, hint, error and required; see `form-design` |
| Data | DataTable, FilterPanel, SavedViews, ColumnChooser, ImportDialog, ExportMenu, Pagination, StatusText | See `data-tables`; StatusText is text only |
| Overlay | Dialog, SidePanel, Tooltip, ConfirmDialog, Toast | Opens from the top; forms start in the first field; focus trap and return; confirm names the object and the consequence |
| Navigation | AppShell, PageFinder, Breadcrumb, Tabs, NotificationCenter | Current item uses `aria-current` or Radix state |
| Layout | PageHeader, SettingsLayout, RecordLayout, DetailList | PageHeader is title plus actions, no default description |
| Work | Timeline, Comments, Attachments, ApprovalQueue, Board, EventCalendar, Avatar | See `work-views` |
| Feedback | Skeleton, Progress, EmptyState, ErrorState, SystemPage, ConnectionBar | ErrorState offers retry; Progress is measured, never invented |
| Access | PermissionGate | For usability only; the API still decides |

Working versions of the core ones are in `templates/frontend/src/components/`.

## Buttons
- Every button that waits for something moves through its states in place: label, then
  "Saving" with an indicator, then "Saved" with a drawn tick, then the label again.
- `ActionButton` does this for one async action. Forms use `useAction` with `Button state`.
- Name the work: `loadingText` "Sending", `successText` "Sent", `errorText` "Not sent".
- The width never changes, a second press does nothing, and keyboard focus stays.
- Show success only after the server confirms it. A failure also says why, near the action.
- All buttons press in slightly. Icons move by meaning through `iconMotion`: forward to
  continue or send, down to download, up to upload, turn to add or refresh, tilt to delete or edit.
- Instant actions have no loading state. Never add a delay to show an animation.
- One `primary` per view. `positive` approves or pays, `destructive` deletes, the rest are
  `secondary` or `ghost`. Color, style and corners come from the project profile, never per screen.

## Pickers
- `Select` and `MultiSelect` gain a search bar above seven options. Pass `onSearch` and
  `loading` when the list lives on the server; `hint` adds a code or place that is also searched.
- Radio buttons suit two to four short choices better than a dropdown.
- Dates are `YYYY-MM-DD`, times `HH:MM`, with no time zone. Pass the business `timeZone` so that
  "today" is right, plus `locale`, `min`, `max` and `isUnavailable`. The server checks them again.
- On phones, calendars and times open at the top of the screen at full width.
- `SearchBar` waits for a pause in typing, then its magnifier becomes the loading indicator.
  `folding` rests as an icon and unfolds over reserved space. It stays open while it holds text.

## Choosing between similar ones
- Switch applies at once; a checkbox waits for Save. A radio group shows all choices, a dropdown hides them.
- `SidePanel` keeps the page in sight for filters, quick details and imports. Use a dialog for a
  short form or a decision, and a page for anything people link to.
- Tooltips name or explain a control. Nothing needed to finish a task is only in a tooltip.
- Avatars are initials, or a photo the person added. They never carry status by color.
- `MoneyInput` gives plain decimal text such as `1250.50`; add it up with `lib/money.ts`, never with
  floating point. `PhoneInput` gives `+255712345678`.

## Workflow
1. Find the closest existing component. Extend it if the meaning is the same.
2. Otherwise write its props and states, then build it.
3. Test keyboard use, name, disabled and error states.
4. Replace the duplicates that prompted it, if in scope.

## Output
One component, tested, used in at least one real place.

## Checklist
- [ ] No second component now does the same job
- [ ] Keyboard and screen reader use works

## Avoid
- Building the whole library before a screen needs it
- A component with a prop for every screen that uses it
