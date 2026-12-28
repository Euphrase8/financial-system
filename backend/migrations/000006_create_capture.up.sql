CREATE TABLE raw_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  body_hash bytea NOT NULL,
  provider text,
  status text NOT NULL DEFAULT 'needs_review' CHECK (status IN ('needs_review', 'recorded', 'ignored')),
  transaction_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, body_hash),
  FOREIGN KEY (user_id, transaction_id) REFERENCES transactions (user_id, id),
  CHECK ((status = 'recorded') = (transaction_id IS NOT NULL))
);
CREATE INDEX raw_messages_review_idx ON raw_messages (user_id, created_at) WHERE status = 'needs_review';
CREATE TABLE attachments (   -- receipts and investment documents
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  transaction_id uuid,
  investment_id uuid,
  file_name text NOT NULL CHECK (char_length(file_name) <= 200),
  content_type text NOT NULL CHECK (content_type IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  content bytea NOT NULL CHECK (octet_length(content) <= 5242880),
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (user_id, transaction_id) REFERENCES transactions (user_id, id),
  FOREIGN KEY (user_id, investment_id) REFERENCES investments (user_id, id),
  CHECK (num_nonnulls(transaction_id, investment_id) <= 1)
);
CREATE INDEX attachments_transaction_idx ON attachments (user_id, transaction_id);
CREATE INDEX attachments_investment_idx ON attachments (user_id, investment_id);
DO $$ DECLARE t text; BEGIN
  FOREACH t IN ARRAY ARRAY['raw_messages','attachments'] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY own ON %I TO finance_app USING (user_id = app_user_id()) WITH CHECK (user_id = app_user_id())', t);
    EXECUTE format('GRANT SELECT, INSERT, DELETE ON %I TO finance_app', t);
  END LOOP;
END $$;
GRANT UPDATE (provider, status, transaction_id) ON raw_messages TO finance_app;
GRANT UPDATE (transaction_id, investment_id) ON attachments TO finance_app;
