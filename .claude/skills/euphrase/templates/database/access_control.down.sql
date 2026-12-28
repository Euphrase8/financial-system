-- Removes all roles and audit history. Back up before running.
DROP TABLE audit_logs;
DROP FUNCTION reject_audit_change();
DROP TABLE user_roles;
DROP TABLE role_permissions;
DROP TABLE roles;
DROP TABLE permissions;
ALTER TABLE users DROP CONSTRAINT uq_users_organization_id;
