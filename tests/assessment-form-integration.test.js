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
    "assessmentFeePreview", "assessmentViolationType", "assessmentHscTscFields",
    "assessmentProcessedTariffCode", "assessmentProcessedTc", "assessmentProcessedPercentage", "assessmentProcessedPrice",
    "assessmentReviewedTariffCode", "assessmentReviewedTc", "assessmentReviewedPercentage", "assessmentReviewedPrice"
  ]) assert.ok(html.includes('id="' + id + '"'), "missing control " + id);
});

test("fee calculation snapshot is recalculated in main process and persisted in SQLite", () => {
  const main = read("desktop/main.js");
  const db = read("desktop/database.js");
  const migration = read("database/migrations/013_assessment_fee_data.sql");
  assert.match(main, /calculateAssessmentFeeData\(input\.assessmentFeeData\)/);
  const rules = read("domain/excel-assessment-rules.js");
  assert.match(rules, /calculateHscTscComparison/);
  assert.match(rules, /reviewed\.percentage - processed\.percentage/);
  assert.match(main, /input\.assessmentFeeData=calculateAssessmentFeeData/);
  assert.match(db, /assessment_fee_json/);
  assert.match(db, /assessmentFeeData=JSON\.parse/);
  assert.match(migration, /ADD COLUMN assessment_fee_json TEXT NOT NULL DEFAULT '\{\}'/);
  assert.match(db, /applyMigration\(db, 13, "013_assessment_fee_data"/);
});

test("complete SQLite migration chain adds and persists assessment fee snapshots", () => {
  const db = new DatabaseSync(":memory:");
  const migrations = [
    "001_initial.sql", "002_assessment_evidence.sql",
    "003_assessment_declaration_links.sql", "004_declaration_office_label.sql",
    "005_duty_comparison_snapshots.sql", "006_assessment_employee_subject.sql",
    "007_device_trust_registry.sql", "008_user_authentication.sql",
    "009_user_display_name.sql", "010_password_recovery_requests.sql",
    "011_customs_office_scope.sql", "012_local_messaging.sql",
    "013_assessment_fee_data.sql"
  ];
  try {
    for (const migration of migrations) db.exec(read("database/migrations/" + migration));
    const columns = db.prepare("PRAGMA table_info(pams_assessment_records)").all();
    assert.ok(columns.some(column => column.name === "assessment_fee_json"));
    const column = columns.find(item => item.name === "assessment_fee_json");
    assert.equal(column.dflt_value, "'{}'");
    assert.equal(column.notnull, 1);
    const snapshot = { vehicleCount: 2, exemptDays: 3, calculations: { totalAmountAfn: 1250 } };
    db.prepare("INSERT INTO pams_assessment_records (id,saved_at,saved_at_text,item_count,items_json,assessment_fee_json) VALUES (?,?,?,?,?,?)")
      .run("assessment-test", "2026-12-12T00:00:00.000Z", "1405/9/21", 1, "[]", JSON.stringify(snapshot));
    const stored = db.prepare("SELECT assessment_fee_json FROM pams_assessment_records WHERE id=?").get("assessment-test");
    assert.deepEqual(JSON.parse(stored.assessment_fee_json), snapshot);
  } finally {
    db.close();
  }
});
