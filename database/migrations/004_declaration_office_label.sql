-- Preserve the customs-office label entered in the current declaration form.
ALTER TABLE declarations ADD COLUMN customs_office_name TEXT;
