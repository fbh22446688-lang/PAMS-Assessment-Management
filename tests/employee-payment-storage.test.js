"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const dbApi=require("../desktop/database");

test("SQLite employee directory persists, searches and audits employee status changes",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-employees-"));
 let db;
 try{
  db=dbApi.initializeDatabase(folder);
  const actor=dbApi.createInitialAdmin(db,{username:"employee.test.admin",password:"Employee-Test-Password-2026!"});
  const saved=dbApi.saveEmployee(db,{id:"EMP-TEST-01",name:"کارمند آزمایشی",code:"P-1001",unit:"گمرک آزمایشی",role:"ناظر",phone:"0700000000",status:"فعال",permissions:["companies.view"],scope:"one",customs:"گمرک آزمایشی"},actor.id);
  assert.equal(saved.code,"P-1001");
  assert.equal(saved.permissions[0],"companies.view");
  assert.equal(dbApi.listEmployees(db,"P-1001").length,1);
  const disabled=dbApi.setEmployeeActive(db,"EMP-TEST-01",false,actor.id);
  assert.equal(disabled.status,"غیرفعال");
  assert.equal(dbApi.getEmployee(db,"EMP-TEST-01").status,"غیرفعال");
 }finally{if(db)db.close();fs.rmSync(folder,{recursive:true,force:true});}
});

test("SQLite payment ledger preserves decimal amounts and central-report history",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-payments-"));
 let db;
 try{
  db=dbApi.initializeDatabase(folder);
  const actor=dbApi.createInitialAdmin(db,{username:"payment.test.admin",password:"Payment-Test-Password-2026!"});
  const saved=dbApi.savePayment(db,{id:"PAY-TEST-01",violationId:"V-100",companyName:"شرکت آزمایشی",violationTitle:"تخلف آزمایشی",amount:"1250.75",date:"1405/09/21",reference:"RCPT-01",note:"آزمون"},actor.id);
  assert.equal(saved.amount,1250.75);
  assert.equal(dbApi.listPayments(db,"pending").length,1);
  const reported=dbApi.markPaymentReported(db,"PAY-TEST-01",actor.id);
  assert.equal(reported.reportedToCenter,true);
  assert.ok(reported.reportedToCenterAt);
  assert.equal(dbApi.listPayments(db,"pending").length,0);
  assert.equal(dbApi.listPayments(db,"reported").length,1);
  assert.equal(dbApi.listPayments(db,"all")[0].amount,1250.75);
  assert.throws(()=>dbApi.markPaymentReported(db,"PAY-TEST-01",null),/PAYMENT_ALREADY_REPORTED/);
 }finally{if(db)db.close();fs.rmSync(folder,{recursive:true,force:true});}
});

test("legacy employee and payment import is atomic, idempotent and preserves reported state",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-legacy-import-"));let db;
 try{
  db=dbApi.initializeDatabase(folder);
  const actor=dbApi.createInitialAdmin(db,{username:"legacy.import.admin",password:"Legacy-Import-Password-2026!"});
  const payload={
   employees:[{id:"OLD-EMP-1",name:"کارمند قدیمی",code:"OLD-100",unit:"گمرک قدیمی",role:"ناظر",status:"فعال",permissions:["payments.view"],scope:"one",customs:"گمرک قدیمی"}],
   payments:[{id:"OLD-PAY-1",violationId:"OLD-V-1",companyName:"شرکت قدیمی",violationTitle:"تخلف قدیمی",amount:"500.25",date:"1405/01/01",reference:"OLD-R-1",note:"قدیمی",createdAt:"2026-01-01T00:00:00.000Z",reportedToCenter:true,reportedToCenterAt:"2026-01-02T00:00:00.000Z"}]
  };
  const first=dbApi.importLegacyEmployeePaymentRecords(db,payload,actor.id);
  assert.deepEqual(first,{employeesImported:1,employeesSkipped:0,paymentsImported:1,paymentsSkipped:0});
  const second=dbApi.importLegacyEmployeePaymentRecords(db,payload,actor.id);
  assert.deepEqual(second,{employeesImported:0,employeesSkipped:1,paymentsImported:0,paymentsSkipped:1});
  assert.equal(dbApi.listPayments(db,"reported")[0].amount,500.25);
  assert.equal(dbApi.listPayments(db,"reported")[0].reportedToCenterAt,"2026-01-02T00:00:00.000Z");
  assert.equal(dbApi.listEmployees(db,"OLD-100").length,1);
  assert.throws(()=>dbApi.importLegacyEmployeePaymentRecords(db,{employees:[{id:"BAD-1",name:"نام ناقص",code:"BAD-1"}],payments:[]},actor.id));
  assert.equal(dbApi.listEmployees(db,"BAD-1").length,0);
 }finally{if(db)db.close();fs.rmSync(folder,{recursive:true,force:true});}
});

test("employee login-account link atomically applies employee permissions to the real user account",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-employee-user-link-"));let db;
 try{
  db=dbApi.initializeDatabase(folder);
  const admin=dbApi.createInitialAdmin(db,{username:"employee.link.admin",password:"Employee-Link-Password-2026!"});
  const account=dbApi.createUser(db,{username:"linked.operator",password:"Linked-Operator-Password-2026!",displayName:"کاربر مرتبط",role:"user",permissions:["dashboard.view"]},admin.id);
  const employee=dbApi.saveEmployeeAndSyncUserPermissions(db,{id:"LINKED-EMP-1",name:"کارمند مرتبط",code:"LINK-100",unit:"گمرک مرکزی",role:"کارمند",status:"فعال",permissions:["payments.view","companies.view"],scope:"one",customs:"گمرک مرکزی",linkedUserId:account.id},admin.id);
  assert.equal(employee.linkedUserId,account.id);
  const actual=db.prepare("SELECT permission_key FROM user_permissions WHERE user_id=? ORDER BY permission_key").all(account.id).map(x=>x.permission_key);
  assert.deepEqual(actual,["companies.view","payments.view"]);
  dbApi.setEmployeeActive(db,"LINKED-EMP-1",false,admin.id);
  assert.equal(db.prepare("SELECT is_active AS active FROM users WHERE id=?").get(account.id).active,0);
  dbApi.setEmployeeActive(db,"LINKED-EMP-1",true,admin.id);
  assert.equal(db.prepare("SELECT is_active AS active FROM users WHERE id=?").get(account.id).active,0,"reactivating employee must not silently reactivate login account");
  assert.throws(()=>dbApi.saveEmployeeAndSyncUserPermissions(db,{id:"LINKED-EMP-2",name:"کارمند دوم",code:"LINK-200",unit:"گمرک دوم",permissions:[],linkedUserId:account.id},admin.id),/UNIQUE/);
  assert.equal(dbApi.listEmployees(db).length,1);
  assert.throws(()=>dbApi.saveEmployeeAndSyncUserPermissions(db,{id:"LINKED-EMP-1",name:"کارمند مرتبط",code:"LINK-100",unit:"گمرک مرکزی",permissions:["not.a.permission"],linkedUserId:account.id},admin.id),/INVALID_EMPLOYEE_PERMISSION_KEY/);
  assert.deepEqual(db.prepare("SELECT permission_key FROM user_permissions WHERE user_id=? ORDER BY permission_key").all(account.id).map(x=>x.permission_key),["companies.view","payments.view"]);
 }finally{if(db)db.close();fs.rmSync(folder,{recursive:true,force:true});}
});
