-- Version 10: offline password-recovery requests for administrator review.
CREATE TABLE IF NOT EXISTS password_recovery_requests (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  full_name TEXT NOT NULL,
  father_name TEXT NOT NULL,
  personnel_no TEXT NOT NULL,
  management TEXT NOT NULL,
  customs_office TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','reviewed','issued','rejected')),
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES users(id),
  admin_note TEXT
);
CREATE INDEX IF NOT EXISTS idx_password_recovery_status_created
  ON password_recovery_requests(status, created_at);
