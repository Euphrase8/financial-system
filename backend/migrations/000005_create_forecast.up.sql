CREATE TABLE purchase_checks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  title text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  amount bigint NOT NULL CHECK (amount > 0),
  fee bigint NOT NULL DEFAULT 0 CHECK (fee >= 0),
  buy_on date NOT NULL,
  target_on date NOT NULL CHECK (target_on >= buy_on),
  verdict text NOT NULL CHECK (verdict IN ('safe', 'tight', 'not_yet')),
  balance_on_target bigint NOT NULL,
  first_safe_on date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX purchase_checks_user_idx ON purchase_checks (user_id, created_at DESC);
CREATE TABLE forecast_snapshots (   -- first prediction of each month, compared with what happened
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  month date NOT NULL CHECK (extract(day FROM month) = 1),
  predicted_end bigint NOT NULL,
  made_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, month)
);
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['purchase_checks','forecast_snapshots'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY own ON %I TO finance_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id())', t);
    EXECUTE format('GRANT SELECT, INSERT ON %I TO finance_app', t);
  END LOOP;
END $$;
GRANT DELETE ON purchase_checks TO finance_app;
