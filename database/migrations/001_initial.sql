-- PAMS SQLite initial schema draft.
-- This migration is not wired into the running app yet.
-- Amounts are stored as integer minor units (for AFN, usually pul).
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS customs_offices (
  id TEXT PRIMARY KEY,
  office_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  province TEXT,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS employees (
  id TEXT PRIMARY KEY,
  personnel_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  job_title TEXT,
  customs_office_id TEXT REFERENCES customs_offices(id),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  employee_id TEXT UNIQUE REFERENCES employees(id),
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0,1)),
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS permissions (
  permission_key TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  module TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_permissions (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  permission_key TEXT NOT NULL REFERENCES permissions(permission_key),
  granted_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (user_id, permission_key)
);

CREATE TABLE IF NOT EXISTS user_customs_scope (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  customs_office_id TEXT NOT NULL REFERENCES customs_offices(id),
  PRIMARY KEY (user_id, customs_office_id)
);

CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  license_number TEXT,
  tin TEXT,
  phone TEXT,
  address TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (length(trim(name)) > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_companies_license_unique
  ON companies(license_number) WHERE license_number IS NOT NULL AND license_number <> '';
CREATE UNIQUE INDEX IF NOT EXISTS idx_companies_tin_unique
  ON companies(tin) WHERE tin IS NOT NULL AND tin <> '';

CREATE TABLE IF NOT EXISTS declarations (
  id TEXT PRIMARY KEY,
  declaration_number TEXT NOT NULL UNIQUE,
  company_id TEXT NOT NULL REFERENCES companies(id),
  customs_office_id TEXT REFERENCES customs_offices(id),
  declaration_date TEXT,
  status TEXT NOT NULL DEFAULT 'registered',
  notes TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS declaration_items (
  id TEXT PRIMARY KEY,
  declaration_id TEXT NOT NULL REFERENCES declarations(id) ON DELETE RESTRICT,
  line_number INTEGER NOT NULL CHECK (line_number > 0),
  item_code TEXT,
  description TEXT NOT NULL,
  declared_quantity TEXT,
  declared_value_minor INTEGER CHECK (declared_value_minor IS NULL OR declared_value_minor >= 0),
  currency_code TEXT NOT NULL DEFAULT 'AFN',
  UNIQUE (declaration_id, line_number)
);

CREATE TABLE IF NOT EXISTS assessments (
  id TEXT PRIMARY KEY,
  declaration_id TEXT NOT NULL REFERENCES declarations(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','review','finalized','cancelled')),
  formula_version TEXT,
  source_document_ref TEXT,
  created_by TEXT REFERENCES users(id),
  finalized_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  finalized_at TEXT
);

CREATE TABLE IF NOT EXISTS assessment_items (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE RESTRICT,
  declaration_item_id TEXT REFERENCES declaration_items(id),
  line_number INTEGER NOT NULL CHECK (line_number > 0),
  input_snapshot TEXT NOT NULL,
  calculation_result TEXT,
  difference_minor INTEGER,
  currency_code TEXT NOT NULL DEFAULT 'AFN',
  UNIQUE (assessment_id, line_number)
);

CREATE TABLE IF NOT EXISTS violations (
  id TEXT PRIMARY KEY,
  assessment_id TEXT REFERENCES assessments(id) ON DELETE RESTRICT,
  declaration_id TEXT NOT NULL REFERENCES declarations(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'under_review' CHECK (status IN ('under_review','confirmed','dismissed')),
  amount_minor INTEGER CHECK (amount_minor IS NULL OR amount_minor >= 0),
  currency_code TEXT NOT NULL DEFAULT 'AFN',
  description TEXT,
  confirmed_by TEXT REFERENCES users(id),
  confirmed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (status <> 'confirmed' OR amount_minor IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  violation_id TEXT NOT NULL REFERENCES violations(id) ON DELETE RESTRICT,
  amount_minor INTEGER NOT NULL CHECK (amount_minor > 0),
  currency_code TEXT NOT NULL DEFAULT 'AFN',
  payment_reference TEXT,
  recorded_by TEXT REFERENCES users(id),
  recorded_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  correction_of TEXT REFERENCES payments(id)
);

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('success','denied','failure')),
  request_id TEXT,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  occurred_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TRIGGER IF NOT EXISTS audit_events_no_update
BEFORE UPDATE ON audit_events BEGIN
  SELECT RAISE(ABORT, 'audit_events are append-only');
END;
CREATE TRIGGER IF NOT EXISTS audit_events_no_delete
BEFORE DELETE ON audit_events BEGIN
  SELECT RAISE(ABORT, 'audit_events are append-only');
END;

CREATE TABLE IF NOT EXISTS devices (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  public_key_fingerprint TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL CHECK (status IN ('pending','paired','revoked')),
  paired_by TEXT REFERENCES users(id),
  paired_at TEXT,
  last_seen_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS change_journal (
  event_id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  entity_revision INTEGER NOT NULL CHECK (entity_revision > 0),
  schema_version INTEGER NOT NULL,
  origin_device_id TEXT NOT NULL REFERENCES devices(id),
  actor_user_id TEXT REFERENCES users(id),
  operation TEXT NOT NULL CHECK (operation IN ('insert','update','tombstone')),
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_change_journal_entity
  ON change_journal(entity_type, entity_id, entity_revision);

CREATE TABLE IF NOT EXISTS peer_acknowledgements (
  peer_device_id TEXT NOT NULL REFERENCES devices(id),
  event_id TEXT NOT NULL REFERENCES change_journal(event_id),
  acknowledged_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  PRIMARY KEY (peer_device_id, event_id)
);

CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('direct','group','announcement')),
  title TEXT,
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES conversations(id),
  sender_user_id TEXT NOT NULL REFERENCES users(id),
  body_ciphertext BLOB NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  edited_at TEXT,
  delivery_state TEXT NOT NULL DEFAULT 'queued'
    CHECK (delivery_state IN ('queued','sent','delivered','read','failed'))
);

CREATE TABLE IF NOT EXISTS attachment_manifests (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES messages(id),
  file_name TEXT NOT NULL,
  mime_type TEXT,
  byte_length INTEGER NOT NULL CHECK (byte_length >= 0),
  sha256 TEXT NOT NULL,
  chunk_count INTEGER NOT NULL CHECK (chunk_count >= 0)
);

CREATE TABLE IF NOT EXISTS backup_records (
  id TEXT PRIMARY KEY,
  file_name TEXT NOT NULL,
  format_version INTEGER NOT NULL,
  encrypted INTEGER NOT NULL CHECK (encrypted IN (0,1)),
  created_by TEXT REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE INDEX IF NOT EXISTS idx_declarations_company ON declarations(company_id);
CREATE INDEX IF NOT EXISTS idx_declarations_customs ON declarations(customs_office_id);
CREATE INDEX IF NOT EXISTS idx_assessments_declaration ON assessments(declaration_id);
CREATE INDEX IF NOT EXISTS idx_violations_declaration ON violations(declaration_id);
CREATE INDEX IF NOT EXISTS idx_payments_violation ON payments(violation_id);
CREATE INDEX IF NOT EXISTS idx_audit_events_time ON audit_events(occurred_at);
