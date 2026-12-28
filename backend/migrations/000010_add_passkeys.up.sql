-- A passkey signs in with the fingerprint or face check of a device.
CREATE TABLE passkeys (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id       uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  credential_id bytea NOT NULL UNIQUE,
  credential    jsonb NOT NULL,                       -- public key and counters; the private key never leaves the device
  name          text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  created_at    timestamptz NOT NULL DEFAULT now(),
  last_used_at  timestamptz
);
CREATE INDEX passkeys_user_idx ON passkeys (user_id);

-- A question that a device must sign. It is answered once, or forgotten.
CREATE TABLE passkey_questions (
  token_hash bytea PRIMARY KEY,
  user_id    uuid REFERENCES users ON DELETE CASCADE, -- empty while nobody is known
  data       jsonb NOT NULL,
  expires_at timestamptz NOT NULL
);
CREATE INDEX passkey_questions_expiry_idx ON passkey_questions (expires_at);

ALTER TABLE passkeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE passkey_questions ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON passkeys, passkey_questions TO finance_identity;
CREATE POLICY identity ON passkeys TO finance_identity USING (true) WITH CHECK (true);
CREATE POLICY identity ON passkey_questions TO finance_identity USING (true) WITH CHECK (true);
