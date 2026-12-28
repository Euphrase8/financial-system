-- Run on a migrated database, which may hold test people: psql -v ON_ERROR_STOP=1 -f migrations/tests/ledger_rules.sql
-- Proves the money rules in the database itself. Everything rolls back at the end.
BEGIN;
CREATE FUNCTION pg_temp.must_fail(statement text, expected text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN EXECUTE statement; SET CONSTRAINTS ALL IMMEDIATE;
  EXCEPTION WHEN OTHERS THEN
    IF SQLSTATE = expected THEN SET CONSTRAINTS ALL DEFERRED; RETURN; END IF;
    RAISE EXCEPTION 'expected %, got % (%): %', expected, SQLSTATE, SQLERRM, statement;
  END;
  RAISE EXCEPTION 'was allowed: %', statement;
END $$;
INSERT INTO users (id, name, email, password_hash) VALUES
  ('00000000-0000-0000-0000-00000000000a', 'A', 'a@example.com', 'x'),
  ('00000000-0000-0000-0000-00000000000b', 'B', 'b@example.com', 'x');
SET LOCAL ROLE finance_app;
SELECT set_config('app.user_id', '00000000-0000-0000-0000-00000000000b', true);
INSERT INTO accounts (id, user_id, name, kind, provider) VALUES ('00000000-0000-0000-0000-0000000000b1', app_user_id(), 'B bank', 'bank', 'nmb');
SELECT set_config('app.user_id', '00000000-0000-0000-0000-00000000000a', true);
INSERT INTO accounts (id, user_id, name, kind, provider) VALUES
  ('00000000-0000-0000-0000-0000000000a1', app_user_id(), 'CRDB', 'bank', 'crdb'),
  ('00000000-0000-0000-0000-0000000000a2', app_user_id(), 'M-Pesa', 'mobile', 'mpesa');
INSERT INTO categories (id, user_id, name, direction, system_key) VALUES ('00000000-0000-0000-0000-0000000000c1', app_user_id(), 'Fees', 'out', 'fees');
INSERT INTO transactions (id, user_id, type, occurred_at, amount, fee, client_id) VALUES
  ('00000000-0000-0000-0000-000000000001', app_user_id(), 'opening', now(), 50000000, 0, gen_random_uuid()),
  ('00000000-0000-0000-0000-000000000002', app_user_id(), 'transfer', now(), 10000000, 50000, gen_random_uuid());
INSERT INTO transaction_lines (user_id, transaction_id, account_id, category_id, is_equity, amount) VALUES
  (app_user_id(), '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', NULL, false, 50000000),
  (app_user_id(), '00000000-0000-0000-0000-000000000001', NULL, NULL, true, -50000000),
  (app_user_id(), '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', NULL, false, -10050000),
  (app_user_id(), '00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a2', NULL, false, 10000000),
  (app_user_id(), '00000000-0000-0000-0000-000000000002', NULL, '00000000-0000-0000-0000-0000000000c1', false, 50000);
SET CONSTRAINTS ALL IMMEDIATE; SET CONSTRAINTS ALL DEFERRED;
DO $$ BEGIN
  -- Transfer 100,000 with a 500 fee: the total drops by the fee only.
  ASSERT (SELECT sum(amount) FROM transaction_lines WHERE account_id IS NOT NULL) = 49950000, 'a transfer must cost only its fee';
  ASSERT (SELECT count(*) FROM accounts) = 2, 'another person''s accounts must be invisible';
END $$;
INSERT INTO transaction_references VALUES (app_user_id(), '00000000-0000-0000-0000-0000000000a1', 'REF1', '00000000-0000-0000-0000-000000000002');
SELECT pg_temp.must_fail($q$INSERT INTO transaction_references VALUES (app_user_id(), '00000000-0000-0000-0000-0000000000a1', 'REF1', '00000000-0000-0000-0000-000000000001')$q$, '23505');
SELECT pg_temp.must_fail($q$INSERT INTO transactions (user_id, type, occurred_at, amount, client_id) VALUES (app_user_id(), 'expense', now(), 100, gen_random_uuid())$q$, '23514');
SELECT pg_temp.must_fail($q$INSERT INTO transaction_lines (user_id, transaction_id, account_id, amount) VALUES (app_user_id(), '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 5)$q$, '23514');
SELECT pg_temp.must_fail($q$INSERT INTO transaction_lines (user_id, transaction_id, account_id, amount) VALUES (app_user_id(), '00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000b1', 5)$q$, '23503');
SELECT pg_temp.must_fail($q$INSERT INTO accounts (user_id, name, kind, provider) VALUES ('00000000-0000-0000-0000-00000000000b', 'x', 'cash', 'cash')$q$, '42501');
SELECT pg_temp.must_fail($q$UPDATE transaction_lines SET amount = 1$q$, '42501');
SELECT pg_temp.must_fail($q$DELETE FROM transactions$q$, '42501');
SELECT pg_temp.must_fail($q$SELECT password_hash FROM users$q$, '42501');
RESET ROLE;
DELETE FROM users WHERE email = 'a@example.com';   -- a customer can leave and take everything with them
DO $$ BEGIN ASSERT (SELECT count(*) FROM transaction_lines WHERE user_id = '00000000-0000-0000-0000-00000000000a') = 0, 'deleting a user must remove the ledger'; END $$;
ROLLBACK;
\echo 'ledger rules: passed'
