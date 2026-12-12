const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("Electron initializes SQLite in the per-user application data folder", () => {
  const main = read(path.join("desktop", "main.js"));
  const database = read(path.join("desktop", "database.js"));
  assert.match(main, /initializeDatabase\(app\.getPath\("userData"\)\)/);
  assert.match(database, /pams\.sqlite/);
  assert.match(database, /DatabaseSync/);
});

test("database migration is applied transactionally and tracked", () => {
  const database = read(path.join("desktop", "database.js"));
  assert.match(database, /BEGIN IMMEDIATE/);
  assert.match(database, /COMMIT/);
  assert.match(database, /ROLLBACK/);
  assert.match(database, /schema_migrations/);
});

test("renderer receives only the narrow database status API", () => {
  const preload = read(path.join("desktop", "preload.js"));
  const main = read(path.join("desktop", "main.js"));
  assert.match(preload, /contextBridge\.exposeInMainWorld/);
  assert.match(preload, /getDatabaseStatus/);
  assert.doesNotMatch(preload, /executeSql|runQuery|rawQuery/i);
  assert.match(main, /ipcMain\.handle\("pams:database-status"/);
});

test("packaged desktop app includes database migration files", () => {
  const pkg = JSON.parse(read("package.json"));
  assert.ok(pkg.build.files.includes("database/**/*"));
});

test("desktop assessment evidence is stored transactionally in SQLite",()=>{
 const database=read(path.join("desktop","database.js"));
 const migration=read(path.join("database","migrations","002_assessment_evidence.sql"));
 const preload=read(path.join("desktop","preload.js"));
 const main=read(path.join("desktop","main.js"));
 assert.match(database,/applyMigration\(db, 2, "002_assessment_evidence"/);
 assert.match(database,/saveAssessmentRecord/);
 assert.match(database,/BEGIN IMMEDIATE/);
 assert.match(database,/createHash\("sha256"\)/);
 assert.match(database,/file_data/);
 assert.match(migration,/pams_assessment_attachments/);
 assert.match(migration,/ON DELETE CASCADE/);
 assert.match(preload,/saveAssessment/);
 assert.match(preload,/getAssessment/);
 assert.match(main,/pams:assessments:save/);
});
test("desktop renderer saves assessments through SQLite instead of localStorage",()=>{
 const app=read("app.js");
 assert.match(app,/window\.pamsDesktop\.saveAssessment\(record\)/);
 assert.match(app,/window\.pamsDesktop\.listAssessments\(\)/);
 assert.match(app,/window\.pamsDesktop\.getAssessment\(/);
});

test("assessment records can link to existing declarations and companies without guessing",()=>{
 const database=read(path.join("desktop","database.js"));
 const migration=read(path.join("database","migrations","003_assessment_declaration_links.sql"));
 const app=read("app.js");
 assert.match(database,/findDeclarationLink/);
 assert.match(database,/WHERE d\.declaration_number = \? COLLATE NOCASE/);
 assert.match(database,/company_mismatch/);
 assert.match(database,/declaration_not_found/);
 assert.match(database,/declaration_id/);
 assert.match(migration,/REFERENCES declarations\(id\)/);
 assert.match(migration,/REFERENCES companies\(id\)/);
 assert.match(database,/CASE WHEN r\.declaration_id IS NOT NULL THEN 'linked'/);
 assert.match(database,/linkStatus/);
});

test("desktop declarations are managed in SQLite with protected references",()=>{
 const database=read(path.join("desktop","database.js"));
 const migration=read(path.join("database","migrations","004_declaration_office_label.sql"));
 const preload=read(path.join("desktop","preload.js"));
 const main=read(path.join("desktop","main.js"));
 const app=read("app.js");
 const html=read("index.html");
 assert.match(database,/applyMigration\(db, 4, "004_declaration_office_label"/);
 assert.match(database,/function listDeclarations/);
 assert.match(database,/function saveDeclaration/);
 assert.match(database,/function deleteDeclaration/);
 assert.match(database,/DECLARATION_HAS_LINKED_RECORDS/);
 assert.match(migration,/customs_office_name/);
 assert.match(preload,/listDeclarations/);
 assert.match(preload,/saveDeclaration/);
 assert.match(main,/pams:declarations:save/);
 assert.match(app,/async function renderSQLiteDeclarations/);
 assert.match(app,/async function loadAssessmentDeclarationPicker/);
 assert.match(app,/assessmentDeclarationPicker/);
 assert.match(app,/ابتدا یک اظهارنامه ثبت‌شده را از فهرست انتخاب کنید/);
 assert.match(html,/id="assessmentDeclarationPicker"/);
});


test("SQLite migration 17 provides audited employee and payment storage APIs",()=>{
 const database=read(path.join("desktop","database.js"));
 const migration=read(path.join("database","migrations","017_employee_payment_records.sql"));
 const main=read(path.join("desktop","main.js"));
 const preload=read(path.join("desktop","preload.js"));
 assert.match(database,/MIGRATION_VERSION = 17/);
 assert.match(database,/applyMigration\(db, 17, "017_employee_payment_records"/);
 assert.match(migration,/CREATE TABLE IF NOT EXISTS pams_employees/);
 assert.match(migration,/CREATE TABLE IF NOT EXISTS pams_payments/);
 assert.match(database,/function saveEmployee/);
 assert.match(database,/function listEmployees/);
 assert.match(database,/function savePayment/);
 assert.match(database,/function markPaymentReported/);
 assert.match(database,/payment\.reported_to_center/);
 assert.match(main,/pams:employees:save/);
 assert.match(main,/pams:payments:save/);
 assert.match(main,/requirePermission\(event,"payments.create"\)/);
 assert.match(preload,/saveEmployee/);
 assert.match(preload,/savePayment/);
 assert.match(preload,/reportPaymentToCenter/);
});
