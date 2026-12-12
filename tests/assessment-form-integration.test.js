"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");
const os = require("node:os");
const databaseApi = require("../desktop/database");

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
    "013_assessment_fee_data.sql", "014_tariff_versions.sql",
    "015_assessment_register_rows.sql"
  ];
  try {
    for (const migration of migrations) db.exec(read("database/migrations/" + migration));
    const columns = db.prepare("PRAGMA table_info(pams_assessment_records)").all();
    assert.ok(columns.some(column => column.name === "assessment_fee_json"));
    for (const name of ["tin","declaration_registered_at","t1_registered_at","exit_date","payment_confirmation","remarks"]) {
      assert.ok(columns.some(column => column.name === name), "missing register header column " + name);
    }
    assert.ok(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='pams_assessment_register_items'").get());
    const column = columns.find(item => item.name === "assessment_fee_json");
    assert.equal(column.dflt_value, "'{}'");
    assert.equal(column.notnull, 1);
    const snapshot = { vehicleCount: 2, exemptDays: 3, calculations: { totalAmountAfn: 1250 } };
    db.prepare("INSERT INTO pams_assessment_records (id,saved_at,saved_at_text,item_count,items_json,assessment_fee_json) VALUES (?,?,?,?,?,?)")
      .run("assessment-test", "2026-12-12T00:00:00.000Z", "1405/9/21", 1, "[]", JSON.stringify(snapshot));
    const stored = db.prepare("SELECT assessment_fee_json FROM pams_assessment_records WHERE id=?").get("assessment-test");
    assert.deepEqual(JSON.parse(stored.assessment_fee_json), snapshot);
    db.prepare("UPDATE pams_assessment_records SET tin=?,declaration_registered_at=?,t1_registered_at=?,exit_date=? WHERE id=?")
      .run("TIN-01","1405/9/20","1405/9/21","","assessment-test");
    db.prepare("INSERT INTO pams_assessment_register_items (id,assessment_id,item_number,item_name,goods_description,violation_type,offender_employee_json,write_off_usd,write_off_afn,payment_confirmation,remarks) VALUES (?,?,?,?,?,?,?,?,?,?,?)")
      .run("item-test","assessment-test",1,"قلم اول","شرح جنس","HSC","[]","100.50","7000","پرداخت شد","یادداشت قلم");
    const header=db.prepare("SELECT tin,declaration_registered_at,t1_registered_at,exit_date FROM pams_assessment_records WHERE id=?").get("assessment-test");
    assert.equal(header.tin,"TIN-01");assert.equal(header.declaration_registered_at,"1405/9/20");assert.equal(header.t1_registered_at,"1405/9/21");assert.equal(header.exit_date,"");
    const child=db.prepare("SELECT item_number,item_name,write_off_usd,write_off_afn,payment_confirmation,remarks FROM pams_assessment_register_items WHERE assessment_id=?").get("assessment-test");
    assert.equal(child.item_number,1);assert.equal(child.item_name,"قلم اول");assert.equal(child.write_off_usd,"100.50");assert.equal(child.write_off_afn,"7000");assert.equal(child.payment_confirmation,"پرداخت شد");assert.equal(child.remarks,"یادداشت قلم");
  } finally {
    db.close();
  }
});

test("existing schema version 14 database upgrades to 18 and retains prior assessments",()=>{
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-v14-upgrade-"));
  const dbPath=path.join(folder,"pams.sqlite");
  let legacy,upgraded;
  const migrations=[
    [1,"001_initial","001_initial.sql"],
    [2,"002_assessment_evidence","002_assessment_evidence.sql"],
    [3,"003_assessment_declaration_links","003_assessment_declaration_links.sql"],
    [4,"004_declaration_office_label","004_declaration_office_label.sql"],
    [5,"005_duty_comparison_snapshots","005_duty_comparison_snapshots.sql"],
    [6,"006_assessment_employee_subject","006_assessment_employee_subject.sql"],
    [7,"007_device_trust_registry","007_device_trust_registry.sql"],
    [8,"008_user_authentication","008_user_authentication.sql"],
    [9,"009_user_display_name","009_user_display_name.sql"],
    [10,"010_password_recovery_requests","010_password_recovery_requests.sql"],
    [11,"011_customs_office_scope","011_customs_office_scope.sql"],
    [12,"012_local_messaging","012_local_messaging.sql"],
    [13,"013_assessment_fee_data","013_assessment_fee_data.sql"],
    [14,"014_tariff_versions","014_tariff_versions.sql"]
  ];
  try{
    legacy=new DatabaseSync(dbPath);
    legacy.exec("PRAGMA foreign_keys=ON");
    for(const [version,name,file] of migrations){
      legacy.exec("BEGIN IMMEDIATE");
      try{
        legacy.exec(read(path.join("database","migrations",file)));
        legacy.prepare("INSERT INTO schema_migrations (version,name) VALUES (?,?)").run(version,name);
        legacy.exec("COMMIT");
      }catch(error){legacy.exec("ROLLBACK");throw error;}
    }
    legacy.prepare("INSERT INTO pams_assessment_records (id,saved_at,saved_at_text,item_count,items_json,assessment_fee_json) VALUES (?,?,?,?,?,?)")
      .run("legacy-v14-assessment","2026-12-12T00:00:00.000Z","1405/9/21",1,JSON.stringify([{name:"قلم قدیمی"}]),"{}");
    legacy.close();legacy=null;
    upgraded=databaseApi.initializeDatabase(folder);
    const version=upgraded.prepare("SELECT MAX(version) AS version FROM schema_migrations").get().version;
    assert.equal(version,18);
    const oldRecord=upgraded.prepare("SELECT id,items_json,tin FROM pams_assessment_records WHERE id=?").get("legacy-v14-assessment");
    assert.equal(oldRecord.id,"legacy-v14-assessment");
    assert.equal(JSON.parse(oldRecord.items_json)[0].name,"قلم قدیمی");
    assert.equal(oldRecord.tin,"");
    assert.ok(upgraded.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pams_assessment_register_items'").get());
  }finally{
    if(legacy)legacy.close();
    if(upgraded)upgraded.close();
    fs.rmSync(folder,{recursive:true,force:true});
  }
});

test("assessment save, history list and detail preserve 200 per-item register rows", () => {
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-assessment-register-"));
  let db;
  try{
    db=databaseApi.initializeDatabase(folder);
    const offenders=[{name:"کارمند اول",fatherName:"ولد",personnelNo:"1001",management:"مدیریت بررسی",department:"بخش اول"}];
    const items=Array.from({length:200},(_,index)=>({name:"قلم "+(index+1),goodsDescription:"شرح کامل جنس "+(index+1),tariff:"12345678",quantity:"1",declared:"100",assessed:"120"}));
    const itemRegisterRows=items.map((item,index)=>({itemNumber:index+1,itemName:item.name,goodsDescription:item.goodsDescription,violationType:"HSC",offenderEmployees:offenders,writeOffUsd:"10.50",writeOffAfn:"700",paymentConfirmation:"تأیید شد",remarks:"یادداشت "+(index+1)}));
    const saved=databaseApi.saveAssessmentRecord(db,{id:"PAMS-REGISTER-200",caseNo:"PCA-200",declarationNo:"",companyName:"شرکت آزمایشی",offenderEmployees:offenders,registerData:{tin:"TIN-1",declarationRegisteredAt:"1405/09/20",t1RegisteredAt:"1405/09/21",exitDate:""},items,itemRegisterRows,assessmentFeeData:{calculations:{totalAmountAfn:0}},attachmentNote:"آزمایش ثبت بدون ضمیمه با یادداشت توضیحی",attachments:[],difference:20});
    assert.equal(saved.registerItems.length,200);
    assert.equal(saved.registerItems[199].goodsDescription,"شرح کامل جنس 200");
    assert.equal(saved.registerItems[199].offenderEmployees[0].personnelNo,"1001");
    const listed=databaseApi.listAssessmentRecords(db);
    assert.equal(listed.length,1);
    assert.equal(listed[0].registerItems.length,200);
    assert.equal(listed[0].registerItems[0].writeOffUsd,"10.50");
    const reopened=databaseApi.getAssessmentRecord(db,"PAMS-REGISTER-200");
    assert.equal(reopened.registerItems.length,200);
    assert.equal(reopened.registerItems[199].remarks,"یادداشت 200");
    assert.equal(reopened.tin,"TIN-1");
    assert.equal(reopened.exitDate,"");
    assert.equal(reopened.registerItems[199].unpaidAmounts,"");
    assert.equal(Object.hasOwn(reopened,"itemsJson"),false);
  } finally {
    if(db)db.close();
    fs.rmSync(folder,{recursive:true,force:true});
  }
});

test("assessment register history renders header fields once and each item as a child row", () => {
  const html=read("index.html");
  const app=read("app.js");
  const db=read("desktop/database.js");
  const main=read("desktop/main.js");
  for(const label of ["شماره سنجش","نام شرکت","TIN","نمبر ثبت اظهارنامه","تاریخ ثبت اظهارنامه","تاریخ ثبت T1","تاریخ خروج","شماره قلم","شرح اجناس","نوع تخلف","مشخصات کارمند متخلف","مبلغ کسرشده USD","مبلغ کسرشده AFN","تأییدیه پرداخت","ملاحظات"]) assert.ok(html.includes(label),"missing register column "+label);
  assert.doesNotMatch(html,/\bAIN\b|AIN نمبر/); assert.doesNotMatch(app,/assessmentAin|\.ain\b/);
  assert.match(app,/escapeHTML\(r\.declarationNo\|\|"—"\)/);
  assert.match(app,/rowspan=/);
  assert.match(app,/registerItems/);
  assert.match(app,/r\.itemRegisterRows\)\&\&r\.itemRegisterRows\.length/);
  assert.ok(app.includes("Array.isArray(item.offenderIndexes)?item.offenderIndexes"));
  assert.match(db,/FROM pams_assessment_register_items WHERE assessment_id=\?/);
  assert.match(db,/if\(!row\.registerItems\.length\)row\.registerItems=legacyItems\.map/);
  assert.match(db,/if\(!registerItems\.length\)registerItems\.push/);
  assert.match(main,/ASSESSMENT_REGISTER_ITEM_COUNT_MISMATCH/);
  assert.match(main,/INVALID_ASSESSMENT_REGISTER_AMOUNT_/);
  assert.match(main,/ASSESSMENT_REGISTER_OFFENDER_NOT_IN_CASE/);
  assert.match(main,/DUPLICATE_ASSESSMENT_REGISTER_OFFENDER/);
  assert.match(html,/id="itemOffenderSelection"/);
  assert.match(html,/id="itemGoodsDescription"/);
  assert.match(html,/id="itemUnpaidAmounts"/);
  assert.match(app,/unpaidAmounts:\$\("itemUnpaidAmounts"\)\.value\.trim\(\)/);
  assert.match(db,/unpaid_amounts AS unpaidAmounts/);
  assert.match(app,/goodsDescription:\$\("itemGoodsDescription"\)\.value\.trim\(\)/);
  assert.match(app,/goodsDescription:item\.goodsDescription\|\|item\.name/);
  assert.match(app,/item\.unpaidAmounts\|\|"—"/);
  assert.match(app,/itemName:item\.name,goodsDescription:item\.goodsDescription\|\|item\.name/);
  assert.equal(html.includes("</select>   </select>"),false);
  assert.match(app,/offenderIndexes/);
  assert.match(app,/حداقل یک کارمند متخلف را برای این قلم انتخاب کنید/);
  assert.match(app,/currentItemOffenderIndexes/);
  assert.match(html,/تاریخ ثبت اظهارنامه \(هجری شمسی\)/);
  assert.match(app,/declarationRegisteredAt:/);
  assert.match(app,/t1RegisteredAt:/);
  assert.match(app,/exitDate:/);
  assert.match(app,/registerDatePairs=/);
  assert.match(app,/currentItemOffenderIndexes/);


});
