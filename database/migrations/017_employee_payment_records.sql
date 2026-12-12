CREATE TABLE IF NOT EXISTS pams_employees (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL CHECK(length(trim(full_name)) BETWEEN 2 AND 180),
  personnel_no TEXT NOT NULL COLLATE NOCASE UNIQUE CHECK(length(trim(personnel_no)) BETWEEN 1 AND 80),
  unit_name TEXT NOT NULL CHECK(length(trim(unit_name)) BETWEEN 1 AND 180),
  job_title TEXT,
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'فعال' CHECK(status IN ('فعال','غیرفعال')),
  permissions_json TEXT NOT NULL DEFAULT '[]' CHECK(json_valid(permissions_json)),
  scope_mode TEXT NOT NULL DEFAULT 'assigned' CHECK(scope_mode IN ('assigned','one','selected','all')),
  customs_scope_text TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  created_by TEXT,
  updated_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_pams_employees_status ON pams_employees(status);
CREATE TABLE IF NOT EXISTS pams_payments (
  id TEXT PRIMARY KEY,
  violation_id TEXT NOT NULL,
  company_name TEXT NOT NULL,
  violation_title TEXT NOT NULL,
  amount TEXT NOT NULL CHECK(CAST(amount AS REAL)>0),
  payment_date TEXT NOT NULL DEFAULT '',
  receipt_reference TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  reported_to_center INTEGER NOT NULL DEFAULT 0 CHECK(reported_to_center IN (0,1)),
  reported_to_center_at TEXT,
  created_by TEXT NOT NULL,
  CHECK((reported_to_center=0 AND reported_to_center_at IS NULL) OR (reported_to_center=1 AND reported_to_center_at IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_pams_payments_violation ON pams_payments(violation_id);
CREATE INDEX IF NOT EXISTS idx_pams_payments_report ON pams_payments(reported_to_center,created_at);
