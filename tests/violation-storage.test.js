"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const dbApi=require("../desktop/database");

function fixture(db){
 const now=new Date().toISOString();
 db.prepare("INSERT INTO companies (id,name,created_at,updated_at) VALUES (?,?,?,?)").run("company-1","شرکت آزمایشی",now,now);
 db.prepare("INSERT INTO customs_offices (id,office_code,name,is_active) VALUES (?,?,?,1)").run("office-1","KND","گمرک آزمایشی");
 db.prepare("INSERT INTO declarations (id,declaration_number,company_id,customs_office_id,created_at,updated_at) VALUES (?,?,?,?,?,?)").run("decl-1","1405-001","company-1","office-1",now,now);
}
function withDb(fn){
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-violations-"));let db;
 try{db=dbApi.initializeDatabase(folder);fixture(db);fn(db);}
 finally{if(db)db.close();fs.rmSync(folder,{recursive:true,force:true});}
}

test("schema migration 019 creates persistent violation records",()=>{
 withDb(db=>{
  assert.equal(dbApi.getDatabaseStatus(db).schemaVersion,19);
  assert.ok(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pams_violation_records'").get());
 });
});
test("violation records save, update and enforce customs-office list scope",()=>{
 withDb(db=>{
  const input={id:"VIO-1",companyId:"company-1",companyName:"شرکت آزمایشی",declarationId:"decl-1",declarationNo:"1405-001",type:"کم‌اظهاری",status:"تحت بررسی",amount:"",date:"1405/09/21",note:"یادداشت"};
  const saved=dbApi.saveViolationRecord(db,input,null,["office-1"]);
  assert.equal(saved.status,"تحت بررسی");
  assert.equal(saved.customsOfficeId,"office-1");
  assert.equal(dbApi.listViolationRecords(db,["office-1"]).length,1);
  assert.equal(dbApi.listViolationRecords(db,["other-office"]).length,0);
  assert.equal(dbApi.getViolationRecord(db,"VIO-1",[]),null);
  const confirmed=dbApi.saveViolationRecord(db,{...input,status:"تأییدشده",amount:"125.5"},null,["office-1"]);
  assert.equal(confirmed.amount,125.5);
  assert.throws(()=>dbApi.saveViolationRecord(db,{...input,id:"VIO-2",declarationId:"",declarationNo:""},null,[]),/CUSTOMS_OFFICE_ACCESS_DENIED/);
  assert.throws(()=>dbApi.saveViolationRecord(db,{...input,declarationId:"",declarationNo:""},null,["office-1"]),/CUSTOMS_OFFICE_ACCESS_DENIED/);
 });
});
test("legacy violation import is idempotent and preserves historical text",()=>{
 withDb(db=>{
  const legacy=[{id:"legacy-1",companyId:"missing-company",companyName:"شرکت قدیمی",declarationId:"",declarationNo:"D-OLD",type:"مورد قدیمی",status:"تأییدشده",amount:"500",date:"1403/01/01",note:"یادداشت قدیمی",createdAt:"2024-03-20T00:00:00.000Z"}];
  assert.deepEqual(dbApi.importLegacyViolationRecords(db,legacy,null),{imported:1,skipped:0});
  assert.deepEqual(dbApi.importLegacyViolationRecords(db,legacy,null),{imported:0,skipped:1});
  const row=dbApi.listViolationRecords(db)[0];
  assert.equal(row.companyName,"شرکت قدیمی");
  assert.equal(row.declarationNo,"D-OLD");
  assert.equal(row.amount,500);
  assert.equal(row.createdAt,"2024-03-20T00:00:00.000Z");
 });
});
test("legacy violation import rolls back the complete batch on malformed data",()=>{
 withDb(db=>{
  assert.throws(()=>dbApi.importLegacyViolationRecords(db,[
   {id:"valid-1",type:"مورد معتبر",status:"تحت بررسی",companyName:"الف"},
   {id:"invalid-2",type:"",status:"تحت بررسی"}
  ],null),/INVALID_LEGACY_VIOLATION_DATA/);
  assert.equal(dbApi.listViolationRecords(db).length,0);
 });
});
test("violation UI uses SQLite and report loads database records; legacy import is admin-only",()=>{
 const app=fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8");
 const main=fs.readFileSync(path.join(__dirname,"..","desktop","main.js"),"utf8");
 const preload=fs.readFileSync(path.join(__dirname,"..","desktop","preload.js"),"utf8");
 assert.match(app,/async function loadViolationsFromStore/);
 assert.match(app,/await window\.pamsDesktop\.saveViolation\(rec\)/);
 assert.match(app,/await Promise\.all\(\[loadViolationsFromStore\(true\),loadPaymentsFromStore\(\)\]\)/);
 assert.match(main,/pams:legacy:import-violations[\s\S]*?requireAdmin\(event\)/);
 assert.match(main,/purpose==="reports"\?"reports\.view":"violations\.view"/);
 assert.match(main,/officeScope\(session\)/);
 assert.match(preload,/listViolations: \(purpose\) => ipcRenderer\.invoke/);
 assert.match(preload,/saveViolation: \(record\) => ipcRenderer\.invoke/);
});
