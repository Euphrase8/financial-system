-- One line for each table with its number of rows, and the sum of all money. Compared after a restore.
SELECT format('SELECT %L AS name, count(*) AS value FROM %I', tablename, tablename) FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename \gexec
SELECT 'money in accounts' AS name, coalesce(sum(amount), 0) AS value FROM transaction_lines WHERE account_id IS NOT NULL;
SELECT 'all lines, must be 0' AS name, coalesce(sum(amount), 0) AS value FROM transaction_lines;
