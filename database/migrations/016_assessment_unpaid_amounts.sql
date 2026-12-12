-- Version 16: preserve the unpaid amounts column from the assessment register workbook.
ALTER TABLE pams_assessment_register_items ADD COLUMN unpaid_amounts TEXT NOT NULL DEFAULT '';
