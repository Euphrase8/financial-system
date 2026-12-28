DROP TABLE distribution_rules, allocations;
-- Refuses to run while investments or debts are in the ledger, so no money record is lost.
ALTER TABLE transaction_lines DROP CONSTRAINT one_target, DROP COLUMN investment_id, DROP COLUMN debt_id,
  ADD CONSTRAINT one_target CHECK (num_nonnulls(account_id, category_id) + is_equity::int = 1);
DROP TABLE debts, investment_valuations, investments, goals;
