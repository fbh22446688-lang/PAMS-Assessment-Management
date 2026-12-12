const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("company CRUD uses prepared SQLite statements", () => {
  const database = read(path.join("desktop", "database.js"));
  assert.match(database, /function listCompanies/);
  assert.match(database, /function saveCompany/);
  assert.match(database, /function deleteCompany/);
  assert.match(database, /INSERT INTO companies/);
  assert.match(database, /UPDATE companies SET/);
  assert.match(database, /SELECT 1 AS found FROM declarations/);
  assert.match(database, /INSERT INTO audit_events/);
});

test("company IPC validates renderer input and exposes limited methods", () => {
  const main = read(path.join("desktop", "main.js"));
  const preload = read(path.join("desktop", "preload.js"));
  for (const channel of ["pams:companies:list", "pams:companies:save", "pams:companies:delete"]) {
    assert.ok(main.includes(channel));
  }
  assert.match(main, /input\[field\]\.length > 250/);
  assert.match(preload, /listCompanies:/);
  assert.match(preload, /saveCompany:/);
  assert.match(preload, /deleteCompany:/);
  assert.doesNotMatch(preload, /rawQuery|executeSql/i);
});

test("Electron company screen uses SQLite bridge instead of localStorage", () => {
  const app = read("app.js");
  assert.match(app, /function renderSQLiteCompanies/);
  assert.match(app, /window\.pamsDesktop\.listCompanies/);
  assert.match(app, /window\.pamsDesktop\.saveCompany/);
  assert.match(app, /window\.pamsDesktop\.deleteCompany/);
  assert.match(app, /if\(key==="companies"&&window\.pamsDesktop\?\.listCompanies\)/);
});
