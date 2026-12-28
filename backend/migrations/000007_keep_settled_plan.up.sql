-- A finished month keeps what was planned then, so changing the item later does not rewrite it.
ALTER TABLE plan_settlements
  ADD COLUMN amount bigint NOT NULL CHECK (amount > 0),
  ADD COLUMN due_on date NOT NULL;
