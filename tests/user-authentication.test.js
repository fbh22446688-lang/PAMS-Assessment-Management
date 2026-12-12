"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {initializeDatabase,closeDatabase,getAuthStatus,createInitialAdmin,authenticateUser}=require("../desktop/database");

test("first-run setup creates exactly one administrator and stores a scrypt hash",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-auth-"));let db;
 try {
  db=initializeDatabase(folder);
  assert.deepEqual(getAuthStatus(db),{needsSetup:true,userCount:0});
  const user=createInitialAdmin(db,{username:"PAMS.Admin",password:"A-Long-Unique-PAMS-Password!"});
  assert.equal(user.role,"admin");assert.equal(user.username,"pams.admin");
  const row=db.prepare("SELECT password_hash,role FROM users WHERE id=?").get(user.id);
  assert.match(row.password_hash,/^scrypt\$/);assert.equal(row.password_hash.includes("A-Long-Unique-PAMS-Password!"),false);
  assert.deepEqual(getAuthStatus(db),{needsSetup:false,userCount:1});
  assert.throws(()=>createInitialAdmin(db,{username:"second.admin",password:"Another-Long-Password!"}),/INITIAL_ADMIN_ALREADY_EXISTS/);
 } finally {if(db)closeDatabase(db);fs.rmSync(folder,{recursive:true,force:true});}
});

test("login verifies password, records audit, and locks after five failures",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-auth-lock-"));let db;
 try {
  db=initializeDatabase(folder);
  const user=createInitialAdmin(db,{username:"supervisor",password:"Correct-PAMS-Password-2026"});
  assert.throws(()=>authenticateUser(db,"supervisor","Wrong-PAMS-Password"),/INVALID_CREDENTIALS/);
  const logged=authenticateUser(db,"SUPERVISOR","Correct-PAMS-Password-2026");
  assert.equal(logged.id,user.id);assert.equal(logged.role,"admin");
  assert.equal(db.prepare("SELECT failed_login_count FROM users WHERE id=?").get(user.id).failed_login_count,0,"successful login resets consecutive failures");
  for(let i=0;i<5;i++) assert.throws(()=>authenticateUser(db,"supervisor","Wrong-PAMS-Password"),i===4?/ACCOUNT_TEMPORARILY_LOCKED/:/INVALID_CREDENTIALS/);
  assert.throws(()=>authenticateUser(db,"supervisor","Correct-PAMS-Password-2026"),/ACCOUNT_TEMPORARILY_LOCKED/);
  const row=db.prepare("SELECT failed_login_count,locked_until FROM users WHERE id=?").get(user.id);
  assert.equal(row.failed_login_count,5);assert.ok(row.locked_until);
  const events=db.prepare("SELECT action,outcome FROM audit_events WHERE entity_type='user' ORDER BY rowid").all();
  assert.ok(events.some(x=>x.action==="auth.login.success"&&x.outcome==="success"));
  assert.equal(events.filter(x=>x.action==="auth.login.failed").length,6,"audit records the initial failed attempt plus five consecutive failures after reset");
 } finally {if(db)closeDatabase(db);fs.rmSync(folder,{recursive:true,force:true});}
});

test("unknown users and malformed passwords are rejected without user enumeration",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-auth-invalid-"));let db;
 try {
  db=initializeDatabase(folder);
  createInitialAdmin(db,{username:"operator",password:"Long-Operator-Password!"});
  assert.throws(()=>authenticateUser(db,"missing-user","Long-Operator-Password!"),/INVALID_CREDENTIALS/);
  assert.throws(()=>authenticateUser(db,"operator","short"),/INVALID_CREDENTIALS/);
  assert.throws(()=>createInitialAdmin(db,{username:"bad user",password:"Long-Operator-Password!"}),/INVALID_USERNAME/);
  assert.throws(()=>createInitialAdmin(db,{username:"operator2",password:"short"}),/12_TO_128/);
 } finally {if(db)closeDatabase(db);fs.rmSync(folder,{recursive:true,force:true});}
});
