-- What the API may do outside one person's data: sign-up, sign-in and sessions.
-- The login role of the API belongs to this role and may switch to finance_app. See deploy/roles.sql.
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'finance_identity') THEN CREATE ROLE finance_identity NOLOGIN; END IF;
END $$;
GRANT USAGE ON SCHEMA public TO finance_identity;

ALTER TABLE users
  ADD email_verified_at timestamptz,
  ADD two_step_secret   bytea,                        -- encrypted with SECRET_KEY, never readable by finance_app
  ADD two_step_on_at    timestamptz,                  -- empty while the first code is not confirmed
  ADD two_step_counter  bigint NOT NULL DEFAULT 0,    -- the last code that was used, so none works twice
  ADD CHECK (two_step_on_at IS NULL OR two_step_secret IS NOT NULL);
ALTER TABLE sessions ADD device text NOT NULL DEFAULT '' CHECK (char_length(device) <= 100);

-- Links in emails, half-finished sign-ins and recovery codes. Each works once.
CREATE TABLE one_time_codes (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  purpose    text NOT NULL CHECK (purpose IN ('reset', 'verify_email', 'sign_in', 'recovery')),
  token_hash bytea NOT NULL UNIQUE,                   -- SHA-256; the token itself is never stored
  tries      int NOT NULL DEFAULT 0,
  expires_at timestamptz,                             -- recovery codes stay until they are used
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (expires_at IS NOT NULL OR purpose = 'recovery')
);
CREATE INDEX one_time_codes_user_idx ON one_time_codes (user_id, purpose);
ALTER TABLE one_time_codes ENABLE ROW LEVEL SECURITY;

GRANT SELECT (email_verified_at, two_step_on_at) ON users TO finance_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON users, sessions, one_time_codes TO finance_identity;
GRANT SELECT, INSERT ON audit_events TO finance_identity;
CREATE POLICY identity ON users TO finance_identity USING (true) WITH CHECK (true);
CREATE POLICY identity ON one_time_codes TO finance_identity USING (true) WITH CHECK (true);
CREATE POLICY identity ON audit_events TO finance_identity USING (true) WITH CHECK (true);
