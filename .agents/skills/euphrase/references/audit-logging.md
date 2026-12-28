# Audit logging

## When
Login events, access changes, money, approvals, deletion, export, settings or support access.

## Record
`id, organization_id, actor_id, actor_type, action, resource_type, resource_id, changes,
result, reason, ip, user_agent, request_id, created_at`

## Rules
- Write it in the same transaction as the change, so neither exists without the other.
  Record denied attempts separately.
- Append only: the application role has no update or delete on the table.
- Store changed fields only. Never store passwords, tokens or codes; mask sensitive values.
- Actions are stable names such as `invoice.approved`.
- Viewing the log needs its own permission and follows tenant scope.
- Retention follows the profile and legal needs. Partition by month when large.

## Workflow
1. List accountable actions with the owner.
2. Add one audit service and call it from domain services, not handlers.
3. Show history on the record with `Timeline`, and a filterable log for administrators with
   `templates/frontend/src/features/admin/AuditPage.tsx`.
4. Test that each action writes exactly one entry and that rollback leaves none.

## Output
Audit table, service, history view and tests.

## Checklist
- [ ] System jobs have an actor too
- [ ] Deleted users still show a readable name
- [ ] Export of the log is itself audited

## Avoid
- Using application logs as the audit trail
- Logging every read without a requirement
