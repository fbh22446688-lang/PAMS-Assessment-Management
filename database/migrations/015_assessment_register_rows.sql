-- Version 15: normalized assessment register header and per-item rows.
ALTER TABLE pams_assessment_records ADD COLUMN tin TEXT NOT NULL DEFAULT '';
ALTER TABLE pams_assessment_records ADD COLUMN ain TEXT NOT NULL DEFAULT '';
ALTER TABLE pams_assessment_records ADD COLUMN declaration_registered_at TEXT NOT NULL DEFAULT '';
ALTER TABLE pams_assessment_records ADD COLUMN t1_registered_at TEXT NOT NULL DEFAULT '';
ALTER TABLE pams_assessment_records ADD COLUMN exit_date TEXT NOT NULL DEFAULT '';
ALTER TABLE pams_assessment_records ADD COLUMN payment_confirmation TEXT NOT NULL DEFAULT '';
ALTER TABLE pams_assessment_records ADD COLUMN remarks TEXT NOT NULL DEFAULT '';
CREATE TABLE IF NOT EXISTS pams_assessment_register_items (
 id TEXT PRIMARY KEY,
 assessment_id TEXT NOT NULL REFERENCES pams_assessment_records(id) ON DELETE CASCADE,
 item_number INTEGER NOT NULL CHECK(item_number>0),
 item_name TEXT NOT NULL DEFAULT '', goods_description TEXT NOT NULL DEFAULT '',
 violation_type TEXT NOT NULL DEFAULT '', offender_employee_json TEXT NOT NULL DEFAULT '[]',
 write_off_usd TEXT NOT NULL DEFAULT '', write_off_afn TEXT NOT NULL DEFAULT '',
 payment_confirmation TEXT NOT NULL DEFAULT '', remarks TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 UNIQUE(assessment_id,item_number)
);
CREATE INDEX IF NOT EXISTS idx_pams_assessment_register_items_assessment ON pams_assessment_register_items(assessment_id,item_number);
