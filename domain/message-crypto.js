"use strict";
const crypto = require("node:crypto");
const ALGORITHM = "aes-256-gcm";
const NONCE_BYTES = 12;
const TAG_BYTES = 16;
const MAX_PLAINTEXT_BYTES = 180 * 1024;
function validateKey(key) {
  if (!Buffer.isBuffer(key) || key.length !== 32) throw new Error("MESSAGE_KEY_MUST_BE_32_BYTES");
}
function validateConversationId(value) {
  if (typeof value !== "string" || !value.trim() || value.length > 128) throw new Error("INVALID_CONVERSATION_ID");
}
function encryptMessage(plaintext, key, conversationId) {
  validateKey(key); validateConversationId(conversationId);
  if (typeof plaintext !== "string") throw new Error("MESSAGE_MUST_BE_TEXT");
  const input = Buffer.from(plaintext, "utf8");
  if (input.length > MAX_PLAINTEXT_BYTES) throw new Error("MESSAGE_TOO_LARGE");
  const nonce = crypto.randomBytes(NONCE_BYTES);
  const cipher = crypto.createCipheriv(ALGORITHM, key, nonce);
  cipher.setAAD(Buffer.from("PAMS-MESSAGE-v1:" + conversationId, "utf8"));
  const ciphertext = Buffer.concat([cipher.update(input), cipher.final()]);
  const packed = Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]);
  return packed.toString("base64");
}
function decryptMessage(encoded, key, conversationId) {
  validateKey(key); validateConversationId(conversationId);
  if (typeof encoded !== "string" || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) throw new Error("INVALID_CIPHERTEXT_ENCODING");
  const packed = Buffer.from(encoded, "base64");
  if (packed.length < NONCE_BYTES + TAG_BYTES || packed.length > MAX_PLAINTEXT_BYTES + NONCE_BYTES + TAG_BYTES) throw new Error("INVALID_CIPHERTEXT_SIZE");
  const nonce = packed.subarray(0, NONCE_BYTES);
  const tag = packed.subarray(NONCE_BYTES, NONCE_BYTES + TAG_BYTES);
  const ciphertext = packed.subarray(NONCE_BYTES + TAG_BYTES);
  const decipher = crypto.createDecipheriv(ALGORITHM, key, nonce);
  decipher.setAAD(Buffer.from("PAMS-MESSAGE-v1:" + conversationId, "utf8"));
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;
function encryptBytes(input,key,conversationId,attachmentId) {
  validateKey(key);validateConversationId(conversationId);
  if(typeof attachmentId!=="string"||!attachmentId.trim()||attachmentId.length>128)throw new Error("INVALID_ATTACHMENT_ID");
  const plaintext=Buffer.from(input);
  if(!plaintext.length||plaintext.length>MAX_ATTACHMENT_BYTES)throw new Error("ATTACHMENT_SIZE_LIMIT");
  const nonce=crypto.randomBytes(NONCE_BYTES),cipher=crypto.createCipheriv(ALGORITHM,key,nonce);
  cipher.setAAD(Buffer.from("PAMS-ATTACHMENT-v1:"+conversationId+":"+attachmentId,"utf8"));
  const ciphertext=Buffer.concat([cipher.update(plaintext),cipher.final()]);
  return Buffer.concat([nonce,cipher.getAuthTag(),ciphertext]);
}
function decryptBytes(input,key,conversationId,attachmentId) {
  validateKey(key);validateConversationId(conversationId);
  if(typeof attachmentId!=="string"||!attachmentId.trim()||attachmentId.length>128)throw new Error("INVALID_ATTACHMENT_ID");
  const packed=Buffer.from(input);
  if(packed.length<NONCE_BYTES+TAG_BYTES+1||packed.length>MAX_ATTACHMENT_BYTES+NONCE_BYTES+TAG_BYTES)throw new Error("INVALID_ATTACHMENT_CIPHERTEXT_SIZE");
  const decipher=crypto.createDecipheriv(ALGORITHM,key,packed.subarray(0,NONCE_BYTES));
  decipher.setAAD(Buffer.from("PAMS-ATTACHMENT-v1:"+conversationId+":"+attachmentId,"utf8"));
  decipher.setAuthTag(packed.subarray(NONCE_BYTES,NONCE_BYTES+TAG_BYTES));
  return Buffer.concat([decipher.update(packed.subarray(NONCE_BYTES+TAG_BYTES)),decipher.final()]);
}

module.exports = { ALGORITHM, MAX_PLAINTEXT_BYTES, MAX_ATTACHMENT_BYTES, encryptMessage, decryptMessage, encryptBytes, decryptBytes };
