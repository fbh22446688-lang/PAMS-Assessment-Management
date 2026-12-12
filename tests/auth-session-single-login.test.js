"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {IDLE_TIMEOUT_MS,createSession,getSession,destroySession,activeSessionWindow}=require("../domain/auth-session");
const user={id:"user-1",username:"staff",role:"user",permissions:["dashboard.view"]};

test("one account cannot hold two simultaneous sessions in separate windows",()=>{
 const sessions=new Map();
 createSession(sessions,101,user,1000);
 assert.equal(activeSessionWindow(user.id),101);
 assert.throws(()=>createSession(sessions,202,user,2000),error=>error.code==="USER_ALREADY_ACTIVE");
 assert.equal(getSession(sessions,101,3000).id,user.id);
 assert.equal(sessions.has(202),false);
});
test("logout releases the account for a new device/window",()=>{
 const sessions=new Map();
 createSession(sessions,101,user,1000);
 destroySession(sessions,101);
 assert.equal(activeSessionWindow(user.id),null);
 assert.equal(createSession(sessions,202,user,2000).id,user.id);
});
test("expired session releases account lock and allows a new login",()=>{
 const sessions=new Map();
 createSession(sessions,101,user,1000);
 assert.equal(getSession(sessions,101,1000+IDLE_TIMEOUT_MS),null);
 assert.equal(activeSessionWindow(user.id),null);
 assert.equal(createSession(sessions,202,user,1000+IDLE_TIMEOUT_MS+1).id,user.id);
});
test("closing or destroying a window releases only its own session",()=>{
 const sessions=new Map();
 createSession(sessions,101,user,1000);
 destroySession(sessions,101);
 assert.equal(sessions.size,0);
 assert.equal(activeSessionWindow(user.id),null);
});
test("a window can replace its own session without leaving a stale account lock",()=>{
 const sessions=new Map();
 createSession(sessions,101,user,1000);
 const other={...user,id:"user-2",username:"staff2"};
 createSession(sessions,101,other,2000);
 assert.equal(activeSessionWindow(user.id),null);
 assert.equal(activeSessionWindow(other.id),101);
});
