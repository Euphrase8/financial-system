-- Run once as the owner of the database, after the first migration:
--   docker compose exec -T db sh -c 'psql -v ON_ERROR_STOP=1 -v password="$API_PASSWORD" -U "$POSTGRES_USER" "$POSTGRES_DB"' < roles.sql
-- Run it again to change the password.
--
-- The owner runs migrations and nothing else. The API signs in as finance_api, which owns no table and
-- is not a superuser. By itself it reaches only sign-in and sessions. For one person's money it must
-- switch to finance_app, where row-level security applies.
\if :{?password}
\else
  \echo 'Give the password: -v password=...'
  \quit 1
\endif
SELECT 'CREATE ROLE finance_api' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'finance_api') \gexec
ALTER ROLE finance_api LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS NOREPLICATION CONNECTION LIMIT 50 PASSWORD :'password';
GRANT finance_identity TO finance_api WITH INHERIT TRUE, SET FALSE;
GRANT finance_app TO finance_api WITH INHERIT FALSE, SET TRUE;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
