-- The last four digits are enough to recognise an account in a message. The full number is never stored.
ALTER TABLE accounts ADD COLUMN number_end text CHECK (number_end ~ '^[0-9]{4}$');
GRANT UPDATE (number_end) ON accounts TO finance_app;
