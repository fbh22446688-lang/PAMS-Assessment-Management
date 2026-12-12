-- Version 14: versioned administrator-managed tariff configuration.
CREATE TABLE IF NOT EXISTS tariff_versions (
  id TEXT PRIMARY KEY,
  fee_code TEXT NOT NULL,
  label TEXT NOT NULL,
  unit TEXT NOT NULL,
  amount_pul INTEGER NOT NULL CHECK (amount_pul >= 0),
  effective_from TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft','approved','superseded')),
  version_no INTEGER NOT NULL CHECK (version_no >= 1),
  notes TEXT,
  created_by TEXT NOT NULL REFERENCES users(id),
  approved_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL,
  approved_at TEXT,
  UNIQUE(fee_code, version_no)
);
CREATE INDEX IF NOT EXISTS idx_tariff_versions_status_date
ON tariff_versions(status, effective_from, fee_code);
