# Roles and permissions

## When
Anything that decides who may see or do what.

## Model
- Permission: `resource:action`. Actions: view, create, edit, delete, approve, export, import, assign, manage.
- Scope: organization, branch, department, team, assigned, own.
- Grant: role, permission, scope. Users may hold several roles; the widest valid scope per permission applies.
- Tables: `roles`, `permissions`, `role_permissions(scope)`, `user_roles`, plus audit. Custom
  roles belong to a tenant; system roles are protected.

## Rules
- Permissions are defined once in code and seeded. Handlers name a permission, never a role.
- Deny by default. A route without a declared permission fails a test.
- Middleware checks the action. The query applies the scope. Both are needed.
- Nobody can grant a permission or scope they do not hold, or change their own roles.
- The last administrator cannot be removed or disabled.
- Requester and approver are different people.
- `manage` is defined explicitly and never means "skip checks".

## Workflow
1. Build the matrix of module, action, role and scope. Get it approved.
2. Add permissions, seed and migration.
3. Enforce with `RequirePermission` and a scoped repository query.
4. Return the caller's effective permissions for `PermissionGate`.
5. Build the admin screens with `settings-hub`, starting from `RolesPage` and `MembersPage` in
   `templates/frontend/src/features/admin/`. Any permission includes viewing. System roles are copied,
   not edited.
   Add access requests and periodic access reviews where the profile asks for them.
6. Apply changes immediately: invalidate cached permissions.
7. Test each role against each action, each scope edge and each escalation attempt.

## Output
Approved matrix, central definitions, enforcement and tests.

## Checklist
- [ ] List, detail, export, search and file download share the same scope
- [ ] Bulk actions check every record
- [ ] Role changes are audited with before and after

## Avoid
- `if role == "admin"` in handlers
- Filtering records in the browser
