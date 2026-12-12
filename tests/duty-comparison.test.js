"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { compareFeeLines, compareAssessmentItems } = require("../domain/duty-comparison");

test("identifies undercharged, overcharged and equal fee lines separately", () => {
  const result = compareFeeLines(
    [
      { feeId: "product-duty", feeCode: "11/41", feeName: "محصول", amountPul: 10000 },
      { feeId: "municipality", feeCode: "44", feeName: "شاروالی", amountPul: 800 },
      { feeId: "education", feeCode: "80", feeName: "معارف", amountPul: 20000 }
    ],
    [
      { feeId: "product-duty", feeCode: "11/41", feeName: "محصول", amountPul: 12000, basis: "approved-value" },
      { feeId: "municipality", feeCode: "44", feeName: "شاروالی", amountPul: 600 },
      { feeId: "education", feeCode: "80", feeName: "معارف", amountPul: 20000 }
    ]
  );
  assert.equal(result.complete, true);
  const byId = Object.fromEntries(result.lines.map(line => [line.feeId, line]));
  assert.equal(byId["product-duty"].status, "undercharged");
  assert.equal(byId.municipality.status, "overcharged");
  assert.equal(byId.education.status, "equal");
  assert.equal(result.underchargedPul, 2000);
  assert.equal(result.overchargedPul, 200);
  assert.equal(result.netDifferencePul, 1800);
  assert.equal(result.status, "pending_authorized_review");
});

test("does not treat a missing fee on either side as zero", () => {
  const result = compareFeeLines(
    [{ feeId: "duty", amountPul: 100 }],
    []
  );
  assert.equal(result.complete, false);
  assert.equal(result.status, "incomplete");
  assert.equal(result.lines[0].status, "incomplete");
  assert.equal(result.lines[0].differencePul, null);
});

test("rejects duplicate fee identifiers and invalid amounts", () => {
  assert.throws(() => compareFeeLines(
    [{ feeId: "x", amountPul: 1 }, { feeId: "x", amountPul: 2 }],
    [{ feeId: "x", amountPul: 1 }]
  ), /Duplicate/);
  assert.throws(() => compareFeeLines(
    [{ feeId: "x", amountPul: -1 }],
    [{ feeId: "x", amountPul: 1 }]
  ), /non-negative/);
});

test("aggregates comparisons by item and marks result informational until authorized", () => {
  const result = compareAssessmentItems([
    {
      itemId: "item-1",
      tariffCode: "0101",
      description: "قلم اول",
      collectedLines: [{ feeId: "duty", amountPul: 500 }],
      approvedLines: [{ feeId: "duty", amountPul: 700 }]
    },
    {
      itemId: "item-2",
      tariffCode: "0202",
      description: "قلم دوم",
      collectedLines: [{ feeId: "fee", amountPul: 900 }],
      approvedLines: [{ feeId: "fee", amountPul: 800 }]
    }
  ]);
  assert.equal(result.underchargedPul, 200);
  assert.equal(result.overchargedPul, 100);
  assert.equal(result.netDifferencePul, 100);
  assert.equal(result.legalEffect, "informational_only_until_authorized_validation");
});

test("rejects duplicate item identifiers", () => {
  assert.throws(() => compareAssessmentItems([
    { itemId: "same", collectedLines: [], approvedLines: [] },
    { itemId: "same", collectedLines: [], approvedLines: [] }
  ]), /Duplicate/);
});

test("SQLite migration stores immutable comparison snapshots and exposes a narrow API", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const root = path.join(__dirname, "..");
  const migration = fs.readFileSync(path.join(root, "database/migrations/005_duty_comparison_snapshots.sql"), "utf8");
  const database = fs.readFileSync(path.join(root, "desktop/database.js"), "utf8");
  const main = fs.readFileSync(path.join(root, "desktop/main.js"), "utf8");
  const preload = fs.readFileSync(path.join(root, "desktop/preload.js"), "utf8");
  assert.match(migration, /REFERENCES pams_assessment_records\(id\)/);
  assert.match(migration, /duty_comparison_no_update/);
  assert.match(migration, /duty_comparison_no_delete/);
  assert.match(database, /applyMigration\(db, 5, "005_duty_comparison_snapshots"/);
  assert.match(database, /saveDutyComparisonSnapshot/);
  assert.match(database, /listDutyComparisonSnapshots/);
  assert.match(main, /pams:duty-comparisons:save/);
  assert.match(preload, /saveDutyComparison/);
  assert.doesNotMatch(preload, /rawQuery|executeSql/);
});

test("assessment screen exposes per-item duty comparison and persistence workflow", () => {
  const fs = require("node:fs");
  const path = require("node:path");
  const root = path.join(__dirname, "..");
  const app = fs.readFileSync(path.join(root, "app.js"), "utf8");
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert.match(html, /id="dutyAssessmentSelect"/);
  assert.match(html, /id="dutyItemSelect"/);
  assert.match(html, /id="dutyAddLine"/);
  assert.match(html, /id="dutyRunComparison"/);
  assert.match(app, /compareAssessmentItems/);
  assert.match(app, /saveDutyComparison/);
  assert.match(app, /صرفاً اطلاعاتی است/);
  assert.match(html, /domain\/duty-comparison\.js/);
});
