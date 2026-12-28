CREATE TABLE goals (   -- akiba
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  target bigint CHECK (target > 0),
  target_on date,
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id)
);
CREATE TABLE investments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),   -- "Land in Kigamboni"
  kind text NOT NULL CHECK (kind IN ('land', 'house', 'car', 'business', 'shares', 'other')),
  target bigint CHECK (target > 0),
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 1000),
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id)
);
CREATE TABLE investment_valuations (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  investment_id uuid NOT NULL,
  valued_on date NOT NULL,
  value bigint NOT NULL CHECK (value >= 0),
  PRIMARY KEY (user_id, investment_id, valued_on),
  FOREIGN KEY (user_id, investment_id) REFERENCES investments (user_id, id)
);
CREATE TABLE debts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  person text NOT NULL CHECK (char_length(person) BETWEEN 1 AND 100),
  direction text NOT NULL CHECK (direction IN ('lent', 'borrowed')),
  due_on date,
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id)
);

-- Investments and debts join the same ledger, so they are balanced like everything else.
ALTER TABLE transaction_lines
  ADD COLUMN investment_id uuid,
  ADD COLUMN debt_id uuid,
  ADD FOREIGN KEY (user_id, investment_id) REFERENCES investments (user_id, id),
  ADD FOREIGN KEY (user_id, debt_id) REFERENCES debts (user_id, id),
  DROP CONSTRAINT one_target,
  ADD CONSTRAINT one_target CHECK (num_nonnulls(account_id, category_id, investment_id, debt_id) + is_equity::int = 1);
CREATE INDEX transaction_lines_investment_idx ON transaction_lines (user_id, investment_id) WHERE investment_id IS NOT NULL;
CREATE INDEX transaction_lines_debt_idx ON transaction_lines (user_id, debt_id) WHERE debt_id IS NOT NULL;

-- Money set aside. It stays in its account but is no longer free to spend.
CREATE TABLE allocations (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  account_id uuid NOT NULL,
  goal_id uuid,
  investment_id uuid,
  amount bigint NOT NULL CHECK (amount <> 0),   -- plus sets aside, minus releases
  occurred_at timestamptz NOT NULL,
  transaction_id uuid,                          -- the income it came from, or the payment that used it
  note text NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id),
  FOREIGN KEY (user_id, goal_id) REFERENCES goals (user_id, id),
  FOREIGN KEY (user_id, investment_id) REFERENCES investments (user_id, id),
  FOREIGN KEY (user_id, transaction_id) REFERENCES transactions (user_id, id),
  CHECK (num_nonnulls(goal_id, investment_id) = 1)
);
CREATE INDEX allocations_account_idx ON allocations (user_id, account_id);
CREATE INDEX allocations_transaction_idx ON allocations (user_id, transaction_id) WHERE transaction_id IS NOT NULL;

CREATE TABLE distribution_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  applies_to text NOT NULL CHECK (applies_to IN ('salary', 'income')),
  position integer NOT NULL,
  goal_id uuid,
  investment_id uuid,
  mode text NOT NULL CHECK (mode IN ('fixed', 'percent')),
  value bigint NOT NULL CHECK (value > 0),      -- minor units, or hundredths of a percent
  FOREIGN KEY (user_id, goal_id) REFERENCES goals (user_id, id),
  FOREIGN KEY (user_id, investment_id) REFERENCES investments (user_id, id),
  UNIQUE (user_id, applies_to, position),
  CHECK (num_nonnulls(goal_id, investment_id) = 1),
  CHECK (mode = 'fixed' OR value <= 10000)
);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['goals','investments','investment_valuations','debts','allocations','distribution_rules'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY own ON %I TO finance_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO finance_app', t);
  END LOOP;
END $$;
GRANT UPDATE (name, target, target_on, archived_at) ON goals TO finance_app;
GRANT UPDATE (title, kind, target, note, archived_at) ON investments TO finance_app;
GRANT UPDATE (value) ON investment_valuations TO finance_app;
GRANT UPDATE (person, due_on, note, archived_at) ON debts TO finance_app;
GRANT DELETE ON distribution_rules TO finance_app;
