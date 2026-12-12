-- Version 6: preserve offender employee details with each assessment record.
ALTER TABLE pams_assessment_records ADD COLUMN offender_employee_json TEXT NOT NULL DEFAULT '{}';
