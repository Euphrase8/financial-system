DROP TABLE audit_events, sessions, users;
DROP FUNCTION app_user_id();
REVOKE USAGE ON SCHEMA public FROM finance_app;
