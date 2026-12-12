"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {IDLE_TIMEOUT_MS,createSession,getSession}=require("../domain/auth-session");

test("authenticated sessions expire after 15 minutes without activity",()=>{
 const sessions=new Map(),start=1000000;
 createSession(sessions,7,{id:"user-1",username:"staff",role:"user"},start);
 assert.equal(IDLE_TIMEOUT_MS,15*60*1000);
 assert.ok(getSession(sessions,7,start+IDLE_TIMEOUT_MS-1));
 assert.equal(getSession(sessions,7,start+IDLE_TIMEOUT_MS),null);
});

test("valid activity extends the 15-minute session deadline",()=>{
 const sessions=new Map(),start=1000000;
 createSession(sessions,8,{id:"user-2",username:"staff2",role:"user"},start);
 assert.ok(getSession(sessions,8,start+10*60*1000));
 assert.ok(getSession(sessions,8,start+24*60*1000));
 assert.equal(getSession(sessions,8,start+39*60*1000),null);
});
