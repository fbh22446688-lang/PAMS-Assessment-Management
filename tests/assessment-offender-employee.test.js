const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");

test("assessment requires offender employee identity and management details", () => {
  const html=read("index.html"), app=read("app.js"), main=read(path.join("desktop","main.js"));
  for(const id of ["offenderEmployeeName","offenderEmployeeFather","offenderEmployeePersonnelNo","offenderEmployeeManagement","offenderEmployeeDepartment"]) assert.match(html,new RegExp('id="'+id+'"'));
  assert.match(app,/missingEmployee/);
  assert.match(app,/offenderEmployee:\{\.\.\.offenderEmployee\}/);
  assert.match(app,/offenderEmployee:\{\.\.\.offenderEmployee\}/);
  assert.match(main,/مشخصات کارمند متخلف الزامی است/);
});

test("offender employee details persist with each SQLite assessment", () => {
  const db=read(path.join("desktop","database.js"));
  const migration=read(path.join("database","migrations","006_assessment_employee_subject.sql"));
  assert.match(db,/applyMigration\(db, 6, "006_assessment_employee_subject"/);
  assert.match(db,/offender_employee_json/);
  assert.match(db,/employeeSubjectJson/);
  assert.match(db,/offenderEmployee=JSON\.parse/);
  assert.match(migration,/ALTER TABLE pams_assessment_records/);
  assert.match(migration,/offender_employee_json TEXT NOT NULL/);
});

test("offender employee details are included in the recoverable draft", () => {
  const app=read("app.js");
  assert.match(app,/offenderEmployee:\{name:/);
  assert.match(app,/saved\.offenderEmployee/);
  assert.match(app,/offenderEmployeePersonnelNo/);
});
