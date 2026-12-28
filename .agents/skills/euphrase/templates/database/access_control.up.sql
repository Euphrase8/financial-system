-- Roles, scoped grants and an append-only audit log.
-- Expects organizations(id) and users(id, organization_id).
ALTER TABLE users ADD CONSTRAINT uq_users_organization_id UNIQUE (organization_id, id);

CREATE TABLE permissions (
    name        text PRIMARY KEY CHECK (name ~ '^[a-z_]+:[a-z_]+$'),
    description text NOT NULL
);

CREATE TABLE roles (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES organizations (id),
    name            text NOT NULL CHECK (name <> ''),
    is_protected    boolean NOT NULL DEFAULT false,
    created_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_roles_organization_name UNIQUE (organization_id, name),
    CONSTRAINT uq_roles_organization_id UNIQUE (organization_id, id)
);

CREATE TABLE role_permissions (
    role_id    uuid NOT NULL REFERENCES roles (id) ON DELETE CASCADE,
    permission text NOT NULL REFERENCES permissions (name),
    scope      text NOT NULL CHECK (scope IN
        ('organization', 'branch', 'department', 'team', 'assigned', 'own')),
    PRIMARY KEY (role_id, permission)
);

-- Composite keys stop a role from one organization reaching another's user.
CREATE TABLE user_roles (
    organization_id uuid NOT NULL,
    user_id         uuid NOT NULL,
    role_id         uuid NOT NULL,
    assigned_by     uuid NOT NULL REFERENCES users (id),
    assigned_at     timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, role_id),
    FOREIGN KEY (organization_id, user_id) REFERENCES users (organization_id, id) ON DELETE CASCADE,
    FOREIGN KEY (organization_id, role_id) REFERENCES roles (organization_id, id),
    CONSTRAINT ck_user_roles_not_self CHECK (assigned_by <> user_id)
);
CREATE INDEX idx_user_roles_role ON user_roles (organization_id, role_id);

-- No foreign key to users: history outlives accounts. actor_name keeps it readable.
CREATE TABLE audit_logs (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organization_id uuid NOT NULL REFERENCES organizations (id),
    actor_id        uuid,
    actor_type      text NOT NULL CHECK (actor_type IN ('user', 'system', 'support')),
    actor_name      text NOT NULL,
    action          text NOT NULL,
    resource_type   text NOT NULL,
    resource_id     text NOT NULL,
    changes         jsonb NOT NULL DEFAULT '{}',
    result          text NOT NULL CHECK (result IN ('success', 'denied', 'failed')),
    reason          text,
    ip              inet,
    user_agent      text,
    request_id      text,
    created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_logs_recent ON audit_logs (organization_id, created_at DESC);
CREATE INDEX idx_audit_logs_resource ON audit_logs (organization_id, resource_type, resource_id);

CREATE FUNCTION reject_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs is append only';
END $$;
CREATE TRIGGER audit_logs_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_logs
    FOR EACH STATEMENT EXECUTE FUNCTION reject_audit_change();
