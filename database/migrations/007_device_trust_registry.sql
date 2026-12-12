-- Version 7: persist peer public identities and one-time pairing challenges.
ALTER TABLE devices ADD COLUMN signing_public_key TEXT;
ALTER TABLE devices ADD COLUMN exchange_public_key TEXT;
CREATE TABLE IF NOT EXISTS device_pairing_challenges (
  device_id TEXT NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  challenge_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  consumed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (device_id, challenge_hash)
);
CREATE INDEX IF NOT EXISTS idx_device_pairing_challenges_expiry
  ON device_pairing_challenges(expires_at, consumed_at);
