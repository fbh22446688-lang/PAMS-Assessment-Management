"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");

const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("assessment renderer and Electron main/database files pass Node syntax checks", () => {
  for (const file of ["app.js", "desktop/main.js", "desktop/database.js", "domain/excel-assessment-rules.js"]) {
    assert.doesNotThrow(() => execFileSync(process.execPath, ["--check", path.join(root, file)]), file + " syntax");
  }
});

test("assessment form loads the shared rules and includes the fee/T1 input controls", () => {
  const html = read("index.html");
  assert.match(html, /src="domain\/excel-assessment-rules\.js"/);
  for (const id of [
    "assessmentVehicleCount", "assessmentScaleFee", "assessmentWireSealFee",
    "assessmentSoilType", "assessmentSoilFee", "assessmentElectronicFormFee",
    "assessmentElectronicAttachmentFee", "assessmentElectronicIncludeForm",
    "assessmentElectronicIncludeAttachment", "assessmentT1StartDate",
    "assessmentT1EndDate", "assessmentExemptDays", "assessmentLandBaseAfn", "assessmentLandDailyRate",
    "assessmentFeePreview"
  ]) assert.ok(html.includes('id="' + id + '"'), "missing control " + id);
});

test("fee calculation snapshot is recalculated in main process and persisted in SQLite", () => {
  const main = read("desktop/main.js");
  const db = read("desktop/database.js");
  const migration = read("database/migrations/013_assessment_fee_data.sql");
  assert.match(main, /calculateAssessmentFeeData\(input\.assessmentFeeData\)/);
  assert.match(db, /assessment_fee_json/);
  assert.match(db, /assessmentFeeData=JSON\.parse/);
  assert.match(migration, /ADD COLUMN assessment_fee_json TEXT NOT NULL DEFAULT '\{\}'/);
  assert.match(db, /applyMigration\(db, 13, "013_assessment_fee_data"/);
});

test("assessment fee migration applies to an existing assessment table", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(read("database/migrations/001_initial.sql"));
    db.exec(read("database/migrations/002_assessment_evidence.sql"));
    db.exec(read("database/migrations/013_assessment_fee_data.sql"));
    const columns = db.prepare("PRAGMA table_info(pams_assessment_records)").all();
    assert.ok(columns.some(column => column.name === "assessment_fee_json"));
    const column = columns.find(item => item.name === "assessment_fee_json");
    assert.equal(column.dflt_value, "'{}'");
    assert.equal(column.notnull, 1);
  } finally {
    db.close();
  }
});
