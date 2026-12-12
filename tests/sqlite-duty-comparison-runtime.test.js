"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  initializeDatabase, closeDatabase, saveCompany, saveDeclaration,
  saveAssessmentRecord, saveDutyComparisonSnapshot, listDutyComparisonSnapshots
} = require("../desktop/database");

test("SQLite applies migration 005 and persists immutable comparison snapshots linked to an assessment", () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "pams-duty-"));
  let db;
  try {
    db = initializeDatabase(folder);
    const company = saveCompany(db, {name:"شرکت آزمایشی"});
    saveDeclaration(db, {number:"TEST-DECL-001",companyId:company.id,customs:"گمرک آزمایشی",date:"1405/01/01",status:"ثبت‌شده",note:""});
    const assessment = saveAssessmentRecord(db, {
      id:"PAMS-TEST-ASSESSMENT-001",
      caseNo:"PCA-TEST-001",
      declarationNo:"TEST-DECL-001",
      companyName:"شرکت آزمایشی",
      offenderEmployees:[{name:"کارمند آزمایشی ۱",fatherName:"ولد آزمایشی",personnelNo:"P-001",management:"مدیریت آزمایشی",department:"بخش آزمایشی"},{name:"کارمند آزمایشی ۲",fatherName:"ولد آزمایشی دوم",personnelNo:"P-002",management:"مدیریت دوم",department:"بخش دوم"}],
      savedAt:"2026-12-12T00:00:00.000Z",
      savedAtText:"آزمایشی",
      items:[{name:"قلم آزمایشی",tariff:"0101",quantity:1,declared:100,assessed:110}],
      attachments:[],
      attachmentNote:"سند آزمایشی برای تست پایگاه داده"
    });
    assert.equal(assessment.id,"PAMS-TEST-ASSESSMENT-001");
    assert.equal(assessment.linkStatus,"linked");
    assert.deepEqual(assessment.offenderEmployees,[{name:"کارمند آزمایشی ۱",fatherName:"ولد آزمایشی",personnelNo:"P-001",management:"مدیریت آزمایشی",department:"بخش آزمایشی"},{name:"کارمند آزمایشی ۲",fatherName:"ولد آزمایشی دوم",personnelNo:"P-002",management:"مدیریت دوم",department:"بخش دوم"}]);

    const comparison = {
      status:"pending_authorized_review",
      complete:true,
      currency:"AFN",
      unit:"pul",
      underchargedPul:1000,
      overchargedPul:0,
      legalEffect:"informational_only_until_authorized_validation",
      items:[]
    };
    const saved = saveDutyComparisonSnapshot(db, {
      id:"PAMS-TEST-COMPARISON-001",
      assessmentId:assessment.id,
      ruleVersion:"test-rules-v1",
      comparison
    });
    assert.equal(saved.created,true);
    assert.equal(saved.status,"pending_authorized_review");

    const rows = listDutyComparisonSnapshots(db, assessment.id);
    assert.equal(rows.length,1);
    assert.deepEqual(rows[0].comparison,comparison);
    assert.throws(() => db.prepare("UPDATE pams_duty_comparison_snapshots SET rule_version='tampered' WHERE id=?").run(saved.id),/immutable/);
    assert.throws(() => db.prepare("DELETE FROM pams_duty_comparison_snapshots WHERE id=?").run(saved.id),/immutable/);
  } finally {
    if (db) closeDatabase(db);
    fs.rmSync(folder,{recursive:true,force:true});
  }
});
