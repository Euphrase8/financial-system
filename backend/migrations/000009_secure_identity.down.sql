DROP POLICY identity ON audit_events;
DROP POLICY identity ON users;
REVOKE ALL ON audit_events, users, sessions FROM finance_identity;
DROP TABLE one_time_codes;
ALTER TABLE sessions DROP COLUMN device;
ALTER TABLE users DROP COLUMN two_step_on_at, DROP COLUMN two_step_secret, DROP COLUMN two_step_counter, DROP COLUMN email_verified_at;
REVOKE USAGE ON SCHEMA public FROM finance_identity;
-- The role stays, because other databases of this server may use it.
