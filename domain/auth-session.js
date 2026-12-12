"use strict";
const IDLE_TIMEOUT_MS=15*60*1000;
const activeWindowByUser=new Map();

function removeSession(sessions,webContentsId) {
  const current=sessions.get(webContentsId);
  if(current && activeWindowByUser.get(current.id)===webContentsId) activeWindowByUser.delete(current.id);
  sessions.delete(webContentsId);
}
function createSession(sessions,webContentsId,user,now=Date.now()) {
  if(!Number.isSafeInteger(webContentsId) || !user || typeof user.id!=="string") throw new Error("INVALID_AUTH_SESSION");
  const existingWindow=activeWindowByUser.get(user.id);
  if(existingWindow!==undefined && existingWindow!==webContentsId) {
    const existing=sessions.get(existingWindow);
    if(existing && now<existing.expiresAt) {
      const error=new Error("این حساب کاربری هم‌اکنون در دستگاه دیگری فعال است. ابتدا از آن دستگاه خارج شوید یا از مدیر سیستم بخواهید نشست را لغو کند.");
      error.code="USER_ALREADY_ACTIVE";
      throw error;
    }
    removeSession(sessions,existingWindow);
  }
  removeSession(sessions,webContentsId);
  const session={id:user.id,username:user.username,role:user.role,displayName:user.displayName||user.username,permissions:Array.isArray(user.permissions)?[...user.permissions]:[],lastActivityAt:now,expiresAt:now+IDLE_TIMEOUT_MS};
  sessions.set(webContentsId,session);
  activeWindowByUser.set(user.id,webContentsId);
  return {...session};
}
function getSession(sessions,webContentsId,now=Date.now()) {
  const session=sessions.get(webContentsId);
  if(!session) return null;
  if(now>=session.expiresAt){removeSession(sessions,webContentsId);return null;}
  session.lastActivityAt=now;
  session.expiresAt=now+IDLE_TIMEOUT_MS;
  return {...session};
}
function destroySession(sessions,webContentsId){removeSession(sessions,webContentsId);}
function activeSessionWindow(userId){return activeWindowByUser.get(userId)??null;}
module.exports={IDLE_TIMEOUT_MS,createSession,getSession,destroySession,activeSessionWindow};
