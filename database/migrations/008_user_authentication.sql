-- Version 8: password authentication, account roles and persistent throttling.
ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin','manager','user'));
ALTER TABLE users ADD COLUMN failed_login_count INTEGER NOT NULL DEFAULT 0 CHECK (failed_login_count >= 0);
ALTER TABLE users ADD COLUMN locked_until TEXT;
ALTER TABLE users ADD COLUMN password_updated_at TEXT;
CREATE INDEX IF NOT EXISTS idx_users_active_role ON users(is_active, role);
