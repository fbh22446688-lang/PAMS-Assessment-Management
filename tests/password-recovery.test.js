"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {initializeDatabase,closeDatabase,createInitialAdmin,createUser,authenticateUser,createPasswordRecoveryRequest,listPasswordRecoveryRequests,updatePasswordRecoveryRequest}=require("../desktop/database");

test("password recovery stores identity details for admin review without changing credentials",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-recovery-"));let db;
 try{
  db=initializeDatabase(folder);
  const admin=createInitialAdmin(db,{username:"rootadmin",password:"Strong-Admin-Password-2026"});
  createUser(db,{username:"staff.one",displayName:"کارمند آزمایشی",password:"Staff-First-Password-2026",role:"user",permissions:[]},admin.id);
  const input={username:"staff.one",fullName:"احمد محمدی",fatherName:"محمد",personnelNo:"P-1042",management:"مدیریت نظارت",customsOffice:"گمرک کندز"};
  const created=createPasswordRecoveryRequest(db,input);
  assert.equal(created.alreadyPending,false);
  assert.equal(authenticateUser(db,"staff.one","Staff-First-Password-2026").username,"staff.one");
  const row=listPasswordRecoveryRequests(db)[0];
  assert.equal(row.fullName,input.fullName);assert.equal(row.fatherName,input.fatherName);assert.equal(row.personnelNo,input.personnelNo);assert.equal(row.management,input.management);assert.equal(row.customsOffice,input.customsOffice);assert.equal(row.status,"pending");
  assert.equal(createPasswordRecoveryRequest(db,input).alreadyPending,true);
  assert.equal(listPasswordRecoveryRequests(db).length,1);
  updatePasswordRecoveryRequest(db,row.id,"reviewed","هویت بررسی شد",admin.id);
  updatePasswordRecoveryRequest(db,row.id,"issued","رمز موقت حضوری تحویل شد",admin.id);
  assert.equal(listPasswordRecoveryRequests(db)[0].status,"issued");
  assert.throws(()=>updatePasswordRecoveryRequest(db,row.id,"rejected","",admin.id),/RECOVERY_REQUEST_CLOSED/);
  assert.throws(()=>updatePasswordRecoveryRequest(db,row.id,"rejected","", "not-admin"),/ACTIVE_ADMIN_REQUIRED/);
 }finally{if(db)closeDatabase(db);fs.rmSync(folder,{recursive:true,force:true});}
});

test("password recovery rejects incomplete or invalid request data",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-recovery-invalid-"));let db;
 try{
  db=initializeDatabase(folder);
  assert.throws(()=>createPasswordRecoveryRequest(db,{username:"bad username"}),/INVALID_RECOVERY_USERNAME/);
  assert.throws(()=>createPasswordRecoveryRequest(db,{username:"staff.one",fullName:"A"}),/INVALID_RECOVERY_DETAILS/);
 }finally{if(db)closeDatabase(db);fs.rmSync(folder,{recursive:true,force:true});}
});
