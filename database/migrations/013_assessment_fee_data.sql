-- Version 13: persist validated vehicle, electronic and T1 fee calculation snapshots.
ALTER TABLE pams_assessment_records
ADD COLUMN assessment_fee_json TEXT NOT NULL DEFAULT '{}';
