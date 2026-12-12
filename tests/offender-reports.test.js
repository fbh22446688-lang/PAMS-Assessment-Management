"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const read=name=>fs.readFileSync(path.join(root,name),"utf8");

test("offender reports are derived from SQLite assessment register rows and preserve customs-office scope",()=>{
 const database=read("desktop/database.js");
 const main=read("desktop/main.js");
 const preload=read("desktop/preload.js");
 const app=read("app.js");
 assert.match(database,/function listAssessmentViolationEntries\(db, allowedOfficeIds = null\)/);
 assert.match(database,/listAssessmentRecords\(db, allowedOfficeIds\)/);
 assert.match(database,/item\.writeOffAfn/);
 assert.match(database,/person\.fatherName/);
 assert.match(database,/person\.personnelNo/);
 assert.match(database,/assessment\.declarationNo/);
 assert.match(main,/pams:offenders:employees[\s\S]*?requirePermission\(event,"employees\.view"\)[\s\S]*?officeScope\(session\)/);
 assert.match(main,/pams:offenders:companies[\s\S]*?requirePermission\(event,"companies\.view"\)[\s\S]*?officeScope\(session\)/);
 assert.match(preload,/listEmployeeOffenderRecords/);
 assert.match(preload,/listCompanyOffenderRecords/);
 assert.match(app,/کارمندان متخلف — گزارش از دیتابیس سنجش‌ها/);
 assert.match(app,/شرکت‌های متخلف — گزارش از دیتابیس سنجش‌ها/);
 assert.match(app,/مجموع مبلغ تخلف \(افغانی\)/);
 assert.match(app,/fatherName/);
 assert.match(app,/personnelNo/);
});
