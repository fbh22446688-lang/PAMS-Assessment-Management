CREATE TABLE IF NOT EXISTS pams_violation_records (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL DEFAULT '',
  company_name TEXT NOT NULL,
  declaration_id TEXT NOT NULL DEFAULT '',
  declaration_no TEXT NOT NULL DEFAULT '',
  violation_type TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('تحت بررسی','تأییدشده')),
  amount TEXT NOT NULL DEFAULT '',
  record_date TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  customs_office_id TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_pams_violation_records_status ON pams_violation_records(status);
CREATE INDEX IF NOT EXISTS idx_pams_violation_records_office ON pams_violation_records(customs_office_id);
CREATE INDEX IF NOT EXISTS idx_pams_violation_records_declaration ON pams_violation_records(declaration_id);
