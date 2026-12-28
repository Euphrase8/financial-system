# Data tables

## When
Presenting structured records. This is the default view for business data.

## Rules
- Pagination, sorting and filtering run on the server unless the full set is small and bounded.
- Sort always ends with a unique column so pages never repeat or skip rows.
- Show only the features this module needs. A 12-row list needs no column manager.
- Neutral header, thin row lines, one row height, optional subtle column lines. No zebra plus borders.
- Text left; money and numbers right with `tabular-nums`; one date format.
- Status through `StatusText`. Row actions are plain outline icons with tooltip and name,
  or one menu when there are more than three.
- Selection: checkbox column, mixed state in the header, and `SelectionBar` with the count and
  actions while anything is selected. Clear it when filters change.
- Rows slide to their new place after sort, add or remove (`useRowMotion`, built in). A row with
  an action running is dimmed and locked through `busyRows`.
- Prefer undo in a toast for deletes that can be reversed. Use `ConfirmDialog` when they cannot.
- Export and bulk actions check permission and scope on the server.

## Extras, only when the profile asks for them
Templates are in `templates/frontend/src/components/table/`.
- `FilterPanel` changes nothing until "Show results". `ActiveFilters` then shows each filter with its
  own remove button. Keep filters in the address.
- `SavedViews` names a search, filters, sort and columns together. Store them per person on the server.
- `ColumnChooser` hides and reorders. The first column names the row and always stays.
- `ImportDialog`: choose a CSV, match columns, see the rows that will be left out and why, import in
  groups. Bad rows never block good ones and can be downloaded to fix. The server checks every row
  again and gives each group an idempotency key, so a retry never saves twice.
- `ExportMenu` states how many records leave: selected, these results or all. Use `lib/csv.ts`, which
  stops spreadsheet formulas. Audit every export.
- Printing a list drops buttons and selection, and brings back the columns hidden on phones.

## Workflow
1. Choose five to eight columns by what users decide with. Give each a priority for small screens.
2. Define the endpoint: `page`, `limit`, `sort`, `q` and named filters. Allowlist sort columns.
3. Keep those parameters in the URL. Debounce search by about 300ms and reset to page one.
4. Use `templates/frontend/src/components/shared/DataTable.tsx` with `selection`, `rowActions`
   and `busyRows` as needed.
5. Loading: skeleton rows first time; keep old rows, dimmed, on refetch.
6. Separate "no records yet" with a create action from "no matches" with clear filters.
7. Footer: total records left, pagination right.
8. Bulk actions state the number selected and whether other pages are included.
9. Test with 0, 1 and many rows, long text and large totals.

## Output
A table wired to a real endpoint with all states.

## Checklist
- [ ] Indexes support the default filter and sort
- [ ] Header cells expose `aria-sort`; the sort control is a button
- [ ] Back restores filters and page
- [ ] Each row action shows progress, result and failure
- [ ] Usable at 360px

## Avoid
- Loading everything and paginating in the browser
- Clickable rows as the only way to open a record
