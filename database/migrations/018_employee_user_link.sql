ALTER TABLE pams_employees
  ADD COLUMN linked_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_pams_employees_linked_user
  ON pams_employees(linked_user_id)
  WHERE linked_user_id IS NOT NULL;
