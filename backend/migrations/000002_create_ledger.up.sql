CREATE TABLE accounts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  name        text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  kind        text NOT NULL CHECK (kind IN ('mobile', 'bank', 'cash')),
  provider    text NOT NULL,             -- mpesa, airtel, selcom, crdb, nmb, dtb, cash, other
  position    integer NOT NULL DEFAULT 0,
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id)
);
CREATE UNIQUE INDEX accounts_name_idx ON accounts (user_id, lower(name)) WHERE archived_at IS NULL;

CREATE TABLE categories (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  name        text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  direction   text NOT NULL CHECK (direction IN ('in', 'out')),
  is_daily    boolean NOT NULL DEFAULT false,   -- counts toward the daily limit
  system_key  text CHECK (system_key IN ('fees', 'unexplained')),
  archived_at timestamptz,
  UNIQUE (user_id, id)
);
CREATE UNIQUE INDEX categories_name_idx ON categories (user_id, direction, lower(name));
CREATE UNIQUE INDEX categories_system_idx ON categories (user_id, direction, system_key) WHERE system_key IS NOT NULL;

CREATE TABLE transactions (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  type        text NOT NULL CHECK (type IN ('opening', 'income', 'expense', 'transfer', 'adjustment', 'investment', 'debt', 'reversal')),
  occurred_at timestamptz NOT NULL,
  amount      bigint NOT NULL CHECK (amount > 0),
  fee         bigint NOT NULL DEFAULT 0 CHECK (fee >= 0),
  payee       text NOT NULL DEFAULT '' CHECK (char_length(payee) <= 200),
  note        text NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
  source      text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'sms', 'import', 'receipt', 'system')),
  client_id   uuid NOT NULL,             -- made on the phone, so a repeated send is stored once
  reverses_id uuid UNIQUE,
  voided_at   timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id),
  UNIQUE (user_id, client_id),
  FOREIGN KEY (user_id, reverses_id) REFERENCES transactions (user_id, id),
  CHECK ((type = 'reversal') = (reverses_id IS NOT NULL))
);
CREATE INDEX transactions_time_idx ON transactions (user_id, occurred_at DESC, id DESC);

-- Plus puts money in, minus takes it out. The lines of one transaction always add up to zero.
CREATE TABLE transaction_lines (
  id             bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id        uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  transaction_id uuid NOT NULL,
  account_id     uuid,
  category_id    uuid,
  is_equity      boolean NOT NULL DEFAULT false,   -- money that existed before the system
  amount         bigint NOT NULL CHECK (amount <> 0),
  FOREIGN KEY (user_id, transaction_id) REFERENCES transactions (user_id, id),
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id),
  FOREIGN KEY (user_id, category_id) REFERENCES categories (user_id, id),
  CONSTRAINT one_target CHECK (num_nonnulls(account_id, category_id) + is_equity::int = 1)
);
CREATE INDEX transaction_lines_transaction_idx ON transaction_lines (user_id, transaction_id);
CREATE INDEX transaction_lines_account_idx ON transaction_lines (user_id, account_id) WHERE account_id IS NOT NULL;
CREATE INDEX transaction_lines_category_idx ON transaction_lines (user_id, category_id) WHERE category_id IS NOT NULL;

CREATE FUNCTION check_transaction_balanced() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target uuid; total bigint; lines integer;
BEGIN
  IF TG_TABLE_NAME = 'transactions' THEN target := NEW.id; ELSE target := NEW.transaction_id; END IF;
  SELECT coalesce(sum(amount), 0), count(*) INTO total, lines FROM transaction_lines WHERE transaction_id = target;
  IF total <> 0 OR lines < 2 THEN
    RAISE EXCEPTION 'transaction % is not balanced (sum %, lines %)', target, total, lines USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER transaction_lines_balanced AFTER INSERT ON transaction_lines
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_transaction_balanced();
CREATE CONSTRAINT TRIGGER transactions_balanced AFTER INSERT ON transactions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_transaction_balanced();

-- A transfer between two own accounts has one reference per account.
CREATE TABLE transaction_references (
  user_id        uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  account_id     uuid NOT NULL,
  reference      text NOT NULL CHECK (char_length(reference) BETWEEN 1 AND 80),
  transaction_id uuid NOT NULL,
  PRIMARY KEY (user_id, account_id, reference),
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id),
  FOREIGN KEY (user_id, transaction_id) REFERENCES transactions (user_id, id)
);
CREATE INDEX transaction_references_transaction_idx ON transaction_references (user_id, transaction_id);

CREATE TABLE account_checks (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  account_id uuid NOT NULL,
  actual     bigint NOT NULL,            -- what the bank or phone really shows
  checked_at timestamptz NOT NULL,
  source     text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'sms', 'import')),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id)
);
CREATE INDEX account_checks_account_idx ON account_checks (user_id, account_id, checked_at DESC);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['accounts','categories','transactions','transaction_lines','transaction_references','account_checks'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY own ON %I TO finance_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO finance_app', t);
  END LOOP;
END $$;
-- History cannot be rewritten: no UPDATE or DELETE on lines, and only voided_at on transactions.
GRANT UPDATE (name, position, archived_at) ON accounts TO finance_app;
GRANT UPDATE (name, is_daily, archived_at) ON categories TO finance_app;
GRANT UPDATE (voided_at) ON transactions TO finance_app;
GRANT DELETE ON transaction_references TO finance_app;
