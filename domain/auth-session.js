"use strict";
const IDLE_TIMEOUT_MS=8*60*60*1000;
function createSession(sessions,webContentsId,user,now=Date.now()) {
  if(!Number.isSafeInteger(webContentsId) || !user || typeof user.id!=="string") throw new Error("INVALID_AUTH_SESSION");
  const session={id:user.id,username:user.username,role:user.role,displayName:user.displayName||user.username,permissions:Array.isArray(user.permissions)?[...user.permissions]:[],lastActivityAt:now,expiresAt:now+IDLE_TIMEOUT_MS};
  sessions.set(webContentsId,session);
  return {...session};
}
function getSession(sessions,webContentsId,now=Date.now()) {
  const session=sessions.get(webContentsId);
  if(!session) return null;
  if(now>=session.expiresAt){sessions.delete(webContentsId);return null;}
  session.lastActivityAt=now;
  session.expiresAt=now+IDLE_TIMEOUT_MS;
  return {...session};
}
function destroySession(sessions,webContentsId){sessions.delete(webContentsId);}
module.exports={IDLE_TIMEOUT_MS,createSession,getSession,destroySession};
