-- Every request that touches a person's money runs as this role, so row-level security applies.
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'finance_app') THEN CREATE ROLE finance_app NOLOGIN; END IF;
END $$;
DO $$ BEGIN EXECUTE format('GRANT finance_app TO %I', current_user); END $$;
GRANT USAGE ON SCHEMA public TO finance_app;

-- The signed-in user, set by the API with set_config('app.user_id', id, true) inside each transaction.
CREATE FUNCTION app_user_id() RETURNS uuid LANGUAGE sql STABLE
  AS $$ SELECT nullif(current_setting('app.user_id', true), '')::uuid $$;

CREATE TABLE users (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name               text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  email              text NOT NULL CHECK (email = lower(email) AND char_length(email) <= 254),
  password_hash      text NOT NULL,
  currency           text NOT NULL DEFAULT 'TZS' CHECK (currency ~ '^[A-Z]{3}$'),
  time_zone          text NOT NULL DEFAULT 'Africa/Dar_es_Salaam',
  -- Money is always whole minor units: 15000.00 TZS is stored as 1500000.
  daily_limit        bigint NOT NULL DEFAULT 0 CHECK (daily_limit >= 0),
  emergency_minimum  bigint NOT NULL DEFAULT 0 CHECK (emergency_minimum >= 0),
  setup_completed_at timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  UNIQUE (email)
);
CREATE TABLE sessions (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  token_hash   bytea NOT NULL UNIQUE,   -- SHA-256 of the cookie; the cookie itself is never stored
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL
);
CREATE INDEX sessions_user_idx ON sessions (user_id);

CREATE TABLE audit_events (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  action      text NOT NULL,
  record_type text NOT NULL,
  record_id   text,
  request_id  text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_events_user_idx ON audit_events (user_id, created_at DESC);

ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON users TO finance_app USING (id = app_user_id()) WITH CHECK (id = app_user_id());
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY own ON audit_events TO finance_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id());
GRANT SELECT (id, name, email, currency, time_zone, daily_limit, emergency_minimum, setup_completed_at, created_at) ON users TO finance_app;
GRANT UPDATE (name, daily_limit, emergency_minimum, setup_completed_at) ON users TO finance_app;
GRANT SELECT, INSERT ON audit_events TO finance_app;
