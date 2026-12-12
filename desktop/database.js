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

function listCompanies(db, search = "") {
  const term = String(search || "").trim();
  return db.prepare("SELECT id, name, license_number AS license, tin, phone, address, created_at AS createdAt, updated_at AS updatedAt FROM companies WHERE (? = '' OR name LIKE ? OR license_number LIKE ? OR tin LIKE ?) ORDER BY name COLLATE NOCASE").all(term, "%" + term + "%", "%" + term + "%", "%" + term + "%");
}
function saveCompany(db, input) {
  const id = input.id || require("node:crypto").randomUUID();
  const now = new Date().toISOString();
  const existing = db.prepare("SELECT id FROM companies WHERE id = ?").get(id);
  if (existing) {
    db.prepare("UPDATE companies SET name=?, license_number=?, tin=?, phone=?, address=?, updated_at=? WHERE id=?").run(input.name,input.license||null,input.tin||null,input.phone||null,input.address||null,now,id);
  } else {
    db.prepare("INSERT INTO companies (id,name,license_number,tin,phone,address,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)").run(id,input.name,input.license||null,input.tin||null,input.phone||null,input.address||null,now,now);
  }
  db.prepare("INSERT INTO audit_events (id,action,entity_type,entity_id,outcome,metadata_json) VALUES (?,?,'company',?,'success',?)").run(require("node:crypto").randomUUID(),existing?"company.update":"company.create",id,JSON.stringify({name:input.name}));
  return db.prepare("SELECT id,name,license_number AS license,tin,phone,address,created_at AS createdAt,updated_at AS updatedAt FROM companies WHERE id=?").get(id);
}
function deleteCompany(db, id) {
  if (db.prepare("SELECT 1 AS found FROM declarations WHERE company_id=? LIMIT 1").get(id)) {
    const error = new Error("COMPANY_HAS_DECLARATIONS"); error.code = "COMPANY_HAS_DECLARATIONS"; throw error;
  }
  const result=db.prepare("DELETE FROM companies WHERE id=?").run(id);
  if(Number(result.changes)>0) db.prepare("INSERT INTO audit_events (id,action,entity_type,entity_id,outcome) VALUES (?,'company.delete','company',?,'success')").run(require("node:crypto").randomUUID(),id);
  return Number(result.changes)>0;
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

module.exports = { initializeDatabase, getDatabaseStatus, closeDatabase, listCompanies, saveCompany, deleteCompany };
