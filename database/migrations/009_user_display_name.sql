-- Version 9: add display names for local user accounts.
ALTER TABLE users ADD COLUMN display_name TEXT;
