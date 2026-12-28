# Settings hub

## When
An area has three or more related administration pages.

## Rules
- One entry in the main sidebar. Sections are listed inside the page on the left,
  then a thin vertical divider, then the content.
- Every section is a nested route, so links, refresh and Back work.
- Sections the user cannot open are not listed, and their routes and APIs still refuse.
- No third sidebar. Use tabs or a detail page for depth.

- Ready pages are in `templates/frontend/src/features/admin/`: `OrganizationPage`, `MembersPage`,
  `RolesPage` and `AuditPage`. They need the endpoints listed in its `api.ts`.

## Workflow
1. Group sections by the user's intent; seven or fewer visible groups.
2. Use `templates/frontend/src/components/shared/SettingsLayout.tsx`.
3. Redirect the hub root to the first section the user may open.
4. On phones, show the section list first, or a select above the content.
5. Save per section. Show unsaved changes. Never save one section from another's button.
6. Audit every change to access, billing and security settings.

## Output
A routed hub with permission-aware navigation.

## Checklist
- [ ] Deep links open the right section with the right active item
- [ ] Content width suits reading: forms about 640px, tables full width
- [ ] Secrets are write-only and show only whether they are set

## Avoid
- Putting each settings page in the main sidebar
- One endless settings page
