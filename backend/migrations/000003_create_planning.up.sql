CREATE TABLE plan_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  kind        text NOT NULL CHECK (kind IN ('salary', 'income', 'bill')),
  title       text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  amount      bigint NOT NULL CHECK (amount > 0),
  schedule    text NOT NULL CHECK (schedule IN ('monthly', 'once')),
  due_day     smallint CHECK (due_day BETWEEN 1 AND 31),   -- 31 means the last day of short months
  due_on      date,
  starts_on   date NOT NULL,
  ends_on     date CHECK (ends_on >= starts_on),
  confirmed   boolean NOT NULL DEFAULT true,   -- side income counts in the prediction only when true
  account_id  uuid,
  category_id uuid,
  archived_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, id),
  FOREIGN KEY (user_id, account_id) REFERENCES accounts (user_id, id),
  FOREIGN KEY (user_id, category_id) REFERENCES categories (user_id, id),
  CHECK ((schedule = 'monthly' AND due_day IS NOT NULL AND due_on IS NULL)
      OR (schedule = 'once' AND due_on IS NOT NULL AND due_day IS NULL))
);
CREATE INDEX plan_items_user_idx ON plan_items (user_id, kind) WHERE archived_at IS NULL;

-- One row says that an item is finished for one month: paid, received or skipped.
CREATE TABLE plan_settlements (
  user_id        uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  plan_item_id   uuid NOT NULL,
  period         date NOT NULL CHECK (extract(day FROM period) = 1),
  status         text NOT NULL CHECK (status IN ('done', 'skipped')),
  transaction_id uuid,
  created_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, plan_item_id, period),
  FOREIGN KEY (user_id, plan_item_id) REFERENCES plan_items (user_id, id),
  FOREIGN KEY (user_id, transaction_id) REFERENCES transactions (user_id, id),
  CHECK ((status = 'done') = (transaction_id IS NOT NULL))
);
CREATE INDEX plan_settlements_transaction_idx ON plan_settlements (user_id, transaction_id);

DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['plan_items','plan_settlements'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY own ON %I TO finance_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO finance_app', t);
  END LOOP;
END $$;
GRANT UPDATE (title, amount, schedule, due_day, due_on, ends_on, confirmed, account_id, category_id, archived_at) ON plan_items TO finance_app;
GRANT DELETE ON plan_settlements TO finance_app;
