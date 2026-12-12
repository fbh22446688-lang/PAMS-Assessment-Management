const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");

const MIGRATION_VERSION = 1;
const MIGRATION_FILE = path.join(__dirname, "..", "database", "migrations", "001_initial.sql");

function initializeDatabase(userDataPath) {
  fs.mkdirSync(userDataPath, { recursive: true });
  const databasePath = path.join(userDataPath, "pams.sqlite");
  const db = new DatabaseSync(databasePath);

  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA busy_timeout = 5000;");

  const migrationSql = fs.readFileSync(MIGRATION_FILE, "utf8");
  db.exec("BEGIN IMMEDIATE;");
  try {
    db.exec(migrationSql);
    db.prepare(
      "INSERT OR IGNORE INTO schema_migrations (version, name) VALUES (?, ?)"
    ).run(MIGRATION_VERSION, "001_initial");
    db.exec("COMMIT;");
  } catch (error) {
    db.exec("ROLLBACK;");
    db.close();
    throw error;
  }

  return db;
}

function getDatabaseStatus(db) {
  if (!db) return { ready: false, schemaVersion: 0, database: "SQLite" };
  const row = db.prepare(
    "SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations"
  ).get();
  const tableCount = db.prepare(
    "SELECT COUNT(*) AS count FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
  ).get();
  return {
    ready: true,
    schemaVersion: Number(row.version),
    tableCount: Number(tableCount.count),
    database: "SQLite"
  };
}

function closeDatabase(db) {
  db.close();
}

module.exports = { initializeDatabase, getDatabaseStatus, closeDatabase };
