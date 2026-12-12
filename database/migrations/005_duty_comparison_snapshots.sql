-- Migration 005: immutable duty comparison snapshots.
-- Immutable snapshots of comparisons between collected and approved fee calculations.
CREATE TABLE IF NOT EXISTS pams_duty_comparison_snapshots (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES pams_assessment_records(id) ON DELETE RESTRICT,
  rule_version TEXT NOT NULL,
  comparison_status TEXT NOT NULL CHECK (comparison_status IN ('incomplete','pending_authorized_review')),
  snapshot_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  CHECK (length(snapshot_json) <= 1000000),
  CHECK (length(trim(rule_version)) > 0)
);
CREATE INDEX IF NOT EXISTS idx_duty_comparisons_assessment
  ON pams_duty_comparison_snapshots(assessment_id, created_at);
CREATE TRIGGER IF NOT EXISTS duty_comparison_no_update
BEFORE UPDATE ON pams_duty_comparison_snapshots BEGIN
  SELECT RAISE(ABORT, 'duty comparison snapshots are immutable');
END;
CREATE TRIGGER IF NOT EXISTS duty_comparison_no_delete
BEFORE DELETE ON pams_duty_comparison_snapshots BEGIN
  SELECT RAISE(ABORT, 'duty comparison snapshots are immutable');
END;
