-- Version 2: durable local assessment snapshots and evidence files.
-- Kept separate from declaration-linked assessments until declaration workflow is integrated.
CREATE TABLE IF NOT EXISTS pams_assessment_records (
  id TEXT PRIMARY KEY,
  case_no TEXT,
  declaration_no TEXT,
  company_name TEXT,
  saved_at TEXT NOT NULL,
  saved_at_text TEXT NOT NULL,
  difference REAL NOT NULL DEFAULT 0,
  item_count INTEGER NOT NULL CHECK (item_count > 0),
  items_json TEXT NOT NULL,
  attachment_note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS pams_assessment_attachments (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES pams_assessment_records(id) ON DELETE CASCADE,
  filename TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0 AND size_bytes <= 2097152),
  sha256 TEXT NOT NULL,
  file_data BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_pams_assessment_records_saved_at
  ON pams_assessment_records(saved_at DESC);
CREATE INDEX IF NOT EXISTS idx_pams_assessment_attachments_assessment
  ON pams_assessment_attachments(assessment_id);
