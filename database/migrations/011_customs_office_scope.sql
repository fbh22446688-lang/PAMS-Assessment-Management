-- Version 11: backfill declaration office IDs for enforceable office-scoped access.
UPDATE declarations
SET customs_office_id = (
  SELECT co.id FROM customs_offices co
  WHERE lower(trim(co.name)) = lower(trim(declarations.customs_office_name))
  LIMIT 1
)
WHERE customs_office_id IS NULL
  AND customs_office_name IS NOT NULL
  AND trim(customs_office_name) <> '';
CREATE INDEX IF NOT EXISTS idx_user_customs_scope_office
  ON user_customs_scope(customs_office_id,user_id);
CREATE INDEX IF NOT EXISTS idx_pams_assessment_declaration
  ON pams_assessment_records(declaration_id);
