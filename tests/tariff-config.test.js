"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {
  initializeDatabase, closeDatabase, createInitialAdmin,
  saveTariffDraft, listTariffVersions, listEffectiveTariffs,
  approveTariffVersion
} = require("../desktop/database");

test("tariff versions require an active admin and approval before use", () => {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"pams-tariffs-"));
  let db;
  try {
    db=initializeDatabase(dir);
    const admin=createInitialAdmin(db,{username:"tariffadmin",password:"Pams-Test-Password-2026!"});
    const draft=saveTariffDraft(db,{
      feeCode:"SCALE",label:"حق‌الوزن",unit:"per_vehicle",
      amountPul:40000,effectiveFrom:"2026-12-01",notes:"مصوبه آزمایشی"
    },admin.id);
    assert.equal(draft.status,"draft");
    assert.equal(listTariffVersions(db,true).length,1);
    assert.equal(listTariffVersions(db,false).length,0);
    assert.equal(listEffectiveTariffs(db,"2026-12-12").length,0);
    assert.throws(()=>saveTariffDraft(db,{
      feeCode:"WIRE",label:"سیم سرغچ",unit:"per_vehicle",
      amountPul:15000,effectiveFrom:"2026-12-01"
    },"not-an-admin"),/ACTIVE_ADMIN_REQUIRED/);
    const approved=approveTariffVersion(db,draft.id,admin.id);
    assert.equal(approved.status,"approved");
    const effective=listEffectiveTariffs(db,"2026-12-12");
    assert.equal(effective.length,1);
    assert.equal(effective[0].feeCode,"SCALE");
    assert.equal(effective[0].amountPul,40000);
    assert.equal(listEffectiveTariffs(db,"2026-11-30").length,0);
    assert.throws(()=>approveTariffVersion(db,draft.id,admin.id),/ONLY_DRAFT_TARIFF_CAN_BE_APPROVED/);
    assert.throws(()=>saveTariffDraft(db,{
      feeCode:"BAD",label:"نام",unit:"x",amountPul:-1,effectiveFrom:"2026-12-01"
    },admin.id),/INVALID_TARIFF_DRAFT/);
  } finally {
    if(db)closeDatabase(db);
    fs.rmSync(dir,{recursive:true,force:true});
  }
});
