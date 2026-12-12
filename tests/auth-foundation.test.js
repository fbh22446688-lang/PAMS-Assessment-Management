"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {hashPassword,verifyPassword,validateUsername,validatePassword}=require("../domain/password-auth");
const {createSession,getSession,destroySession,IDLE_TIMEOUT_MS}=require("../domain/auth-session");
test("password hashes use salted scrypt and verify without storing plaintext",()=>{
 const password="A-Long-Unique-PAMS-Password!";
 const first=hashPassword(password),second=hashPassword(password);
 assert.notEqual(first,password);assert.notEqual(first,second);
 assert.equal(verifyPassword(password,first),true);
 assert.equal(verifyPassword("wrong-password",first),false);
 assert.equal(verifyPassword(password,"legacy-plaintext"),false);
});
test("username and password policy reject unsafe values",()=>{
 assert.equal(validateUsername("PAMS.Admin"),"pams.admin");
 assert.throws(()=>validateUsername("x"),/INVALID_USERNAME/);
 assert.throws(()=>validateUsername("bad name"),/INVALID_USERNAME/);
 assert.throws(()=>validatePassword("short"),/12_TO_128/);
 assert.throws(()=>validatePassword("x".repeat(129)),/12_TO_128/);
});
test("authentication sessions are bound to a window and expire after inactivity",()=>{
 const sessions=new Map(),user={id:"u1",username:"admin",role:"admin"};
 createSession(sessions,7,user,1000);
 assert.equal(getSession(sessions,8,1001),null);
 assert.equal(getSession(sessions,7,1001).username,"admin");
 assert.equal(getSession(sessions,7,1001).expiresAt,1001+IDLE_TIMEOUT_MS);
 assert.equal(getSession(sessions,7,1001+IDLE_TIMEOUT_MS),null);
 createSession(sessions,7,user,2000);destroySession(sessions,7);
 assert.equal(getSession(sessions,7,2001),null);
});
