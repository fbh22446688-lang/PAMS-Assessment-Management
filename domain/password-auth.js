"use strict";
const crypto = require("node:crypto");
const COST = 16384;
const BLOCK_SIZE = 8;
const PARALLEL = 1;
const KEY_LENGTH = 64;
const MAX_MEMORY = 64 * 1024 * 1024;
const DUMMY_SALT = Buffer.from("cGFtcy1hdXRoLWR1bW15LXNhbHQ", "base64url");
const DUMMY_HASH = crypto.scryptSync("not-a-real-user-password", DUMMY_SALT, KEY_LENGTH, {N:COST,r:BLOCK_SIZE,p:PARALLEL,maxmem:MAX_MEMORY});
function validateUsername(value) {
  if (typeof value !== "string") throw new Error("INVALID_USERNAME");
  const username=value.trim().toLowerCase();
  if (username.length<3 || username.length>40 || !/^[a-z0-9][a-z0-9._-]*$/.test(username)) throw new Error("INVALID_USERNAME");
  return username;
}
function validatePassword(value) {
  if (typeof value!=="string" || value.length<12 || value.length>128 || value.includes("\u0000")) throw new Error("PASSWORD_MUST_BE_12_TO_128_CHARACTERS");
  return value;
}
function hashPassword(password) {
  validatePassword(password);
  const salt=crypto.randomBytes(16);
  const key=crypto.scryptSync(password,salt,KEY_LENGTH,{N:COST,r:BLOCK_SIZE,p:PARALLEL,maxmem:MAX_MEMORY});
  return ["scrypt",COST,BLOCK_SIZE,PARALLEL,salt.toString("base64url"),key.toString("base64url")].join("$");
}
function verifyPassword(password, encoded) {
  if (typeof password!=="string" || typeof encoded!=="string") {
    crypto.scryptSync(typeof password==="string"?password:"",DUMMY_SALT,KEY_LENGTH,{N:COST,r:BLOCK_SIZE,p:PARALLEL,maxmem:MAX_MEMORY});
    return false;
  }
  const parts=encoded.split("$");
  if(parts.length!==6 || parts[0]!=="scrypt" || Number(parts[1])!==COST || Number(parts[2])!==BLOCK_SIZE || Number(parts[3])!==PARALLEL) {
    crypto.scryptSync(password,DUMMY_SALT,KEY_LENGTH,{N:COST,r:BLOCK_SIZE,p:PARALLEL,maxmem:MAX_MEMORY});
    return false;
  }
  try {
    const salt=Buffer.from(parts[4],"base64url"), expected=Buffer.from(parts[5],"base64url");
    if(salt.length!==16 || expected.length!==KEY_LENGTH) return false;
    const actual=crypto.scryptSync(password,salt,KEY_LENGTH,{N:COST,r:BLOCK_SIZE,p:PARALLEL,maxmem:MAX_MEMORY});
    return crypto.timingSafeEqual(actual,expected);
  } catch { return false; }
}
module.exports={validateUsername,validatePassword,hashPassword,verifyPassword};
