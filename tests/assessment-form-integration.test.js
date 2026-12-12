"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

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
    "assessmentT1EndDate", "assessmentLandBaseAfn", "assessmentLandDailyRate",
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
