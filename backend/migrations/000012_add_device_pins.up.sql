-- A PIN opens the app on one device. It is the app's own PIN, never one of a bank or mobile money.
CREATE TABLE device_pins (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  token_hash   bytea NOT NULL UNIQUE,                 -- of the secret that only the device holds
  pin_check    bytea NOT NULL,                        -- the PIN mixed with that secret, so this table alone reveals no PIN
  name         text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 100),
  failed       smallint NOT NULL DEFAULT 0 CHECK (failed >= 0),
  created_at   timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz
);
CREATE INDEX device_pins_user_idx ON device_pins (user_id);

-- Signing a device out from another one also ends its PIN.
ALTER TABLE sessions ADD device_pin_id uuid REFERENCES device_pins ON DELETE SET NULL;
CREATE INDEX sessions_device_pin_idx ON sessions (device_pin_id);

ALTER TABLE device_pins ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON device_pins TO finance_identity;
CREATE POLICY identity ON device_pins TO finance_identity USING (true) WITH CHECK (true);
