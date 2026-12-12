"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {initializeDatabase,closeDatabase,createInitialAdmin,createUser,listUsers,updateUserPermissions,setUserRole,setUserActive,resetUserPassword,authenticateUser,userHasPermission}=require("../desktop/database");

test("administrator can create a user and assign only catalog permissions",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-user-admin-"));let db;
 try{
  db=initializeDatabase(folder);
  const admin=createInitialAdmin(db,{username:"rootadmin",password:"Strong-Admin-Password-2026"});
  const user=createUser(db,{username:"staff.one",displayName:"کارمند آزمایشی",password:"Staff-First-Password-2026",role:"user",permissions:["companies.view","assessment.view"]},admin.id);
  assert.equal(user.role,"user");assert.equal(user.isActive,true);
  assert.equal(userHasPermission(db,user.id,"companies.view"),true);
  assert.equal(userHasPermission(db,user.id,"companies.delete"),false);
  const login=authenticateUser(db,"staff.one","Staff-First-Password-2026");
  assert.deepEqual(login.permissions,["assessment.view","companies.view"]);
  assert.equal(listUsers(db).length,2);
 }finally{if(db)closeDatabase(db);fs.rmSync(folder,{recursive:true,force:true});}
});

test("administrator can update permissions, role, status and reset another user's password",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-user-change-"));let db;
 try{
  db=initializeDatabase(folder);
  const admin=createInitialAdmin(db,{username:"rootadmin",password:"Strong-Admin-Password-2026"});
  const user=createUser(db,{username:"staff.two",displayName:"کارمند دوم",password:"Staff-Second-Password-2026",role:"user",permissions:["dashboard.view"]},admin.id);
  updateUserPermissions(db,user.id,["reports.view","reports.export"],admin.id);
  assert.deepEqual(listUsers(db).find(x=>x.id===user.id).permissions,["reports.export","reports.view"]);
  assert.equal(setUserRole(db,user.id,"manager",admin.id).role,"manager");
  resetUserPassword(db,user.id,"New-Staff-Password-2026",admin.id);
  assert.throws(()=>authenticateUser(db,"staff.two","Staff-Second-Password-2026"),/INVALID_CREDENTIALS/);
  assert.equal(authenticateUser(db,"staff.two","New-Staff-Password-2026").role,"manager");
  setUserActive(db,user.id,false,admin.id);
  assert.equal(listUsers(db).find(x=>x.id===user.id).isActive,false);
  assert.throws(()=>authenticateUser(db,"staff.two","New-Staff-Password-2026"),/INVALID_CREDENTIALS/);
  setUserActive(db,user.id,true,admin.id);
  assert.equal(authenticateUser(db,"staff.two","New-Staff-Password-2026").id,user.id);
  const actions=db.prepare("SELECT action FROM audit_events WHERE entity_type='user' ORDER BY rowid").all().map(x=>x.action);
  for(const action of ["user.created","user.permissions.updated","user.role.updated","user.password.reset","user.status.updated"])assert.ok(actions.includes(action),action);
 }finally{if(db)closeDatabase(db);fs.rmSync(folder,{recursive:true,force:true});}
});

test("user administration rejects non-admin actors, invalid permissions and unsafe admin changes",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-user-guard-"));let db;
 try{
  db=initializeDatabase(folder);
  const admin=createInitialAdmin(db,{username:"rootadmin",password:"Strong-Admin-Password-2026"});
  const user=createUser(db,{username:"staff.three",displayName:"کارمند سوم",password:"Staff-Third-Password-2026",role:"user",permissions:[]},admin.id);
  assert.throws(()=>createUser(db,{username:"other.staff",displayName:"دیگری",password:"Other-Staff-Password-2026",role:"user",permissions:[]},user.id),/ACTIVE_ADMIN_REQUIRED/);
  assert.throws(()=>updateUserPermissions(db,user.id,["unknown.permission"],admin.id),/INVALID_PERMISSION_LIST/);
  assert.throws(()=>setUserRole(db,admin.id,"manager",admin.id),/ADMIN_ROLE_IMMUTABLE/);
  assert.throws(()=>updateUserPermissions(db,admin.id,[],admin.id),/ADMIN_PERMISSIONS_IMMUTABLE/);
  assert.throws(()=>setUserActive(db,admin.id,false,admin.id),/CANNOT_DEACTIVATE_SELF/);
  assert.throws(()=>resetUserPassword(db,admin.id,"New-Admin-Password-2026",admin.id),/INVALID_PASSWORD_RESET_TARGET/);
 }finally{if(db)closeDatabase(db);fs.rmSync(folder,{recursive:true,force:true});}
});
