-- Version 3: link assessment snapshots to existing declaration/company records.
ALTER TABLE pams_assessment_records ADD COLUMN declaration_id TEXT REFERENCES declarations(id) ON DELETE RESTRICT;
ALTER TABLE pams_assessment_records ADD COLUMN company_id TEXT REFERENCES companies(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS idx_pams_assessment_records_declaration
  ON pams_assessment_records(declaration_id);
CREATE INDEX IF NOT EXISTS idx_pams_assessment_records_company
  ON pams_assessment_records(company_id);
