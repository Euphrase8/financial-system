CREATE TABLE organizations (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name       text NOT NULL CHECK (name <> ''),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE customers (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id uuid NOT NULL REFERENCES organizations (id),
    name            text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200),
    email           text NOT NULL CHECK (email = lower(email)),
    status          text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
    created_at      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_customers_organization_email UNIQUE (organization_id, email)
);

-- Serves the default list: one organization, newest first.
CREATE INDEX idx_customers_organization_created
    ON customers (organization_id, created_at DESC, id DESC);
