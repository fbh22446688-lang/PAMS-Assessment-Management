"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { encryptMessage, decryptMessage } = require("../domain/message-crypto");
test("AES-256-GCM encrypts and decrypts a private message", () => {
  const key = crypto.randomBytes(32);
  const encrypted = encryptMessage("سلام، پیام محرمانه PAMS", key, "conversation-1");
  assert.notEqual(encrypted, "سلام، پیام محرمانه PAMS");
  assert.equal(decryptMessage(encrypted, key, "conversation-1"), "سلام، پیام محرمانه PAMS");
});
test("message encryption uses a fresh nonce for each message", () => {
  const key = crypto.randomBytes(32);
  const a = encryptMessage("same text", key, "c1");
  const b = encryptMessage("same text", key, "c1");
  assert.notEqual(a, b);
  assert.equal(decryptMessage(a, key, "c1"), "same text");
  assert.equal(decryptMessage(b, key, "c1"), "same text");
});
test("tampering, wrong keys and wrong conversation IDs are rejected", () => {
  const key = crypto.randomBytes(32);
  const encrypted = encryptMessage("confidential", key, "c1");
  const bytes = Buffer.from(encrypted, "base64"); bytes[bytes.length - 1] ^= 1;
  assert.throws(() => decryptMessage(bytes.toString("base64"), key, "c1"));
  assert.throws(() => decryptMessage(encrypted, crypto.randomBytes(32), "c1"));
  assert.throws(() => decryptMessage(encrypted, key, "c2"));
});
test("invalid keys and oversized messages are rejected", () => {
  assert.throws(() => encryptMessage("x", Buffer.alloc(16), "c1"), /MESSAGE_KEY_MUST_BE_32_BYTES/);
  assert.throws(() => encryptMessage("x".repeat(180 * 1024 + 1), crypto.randomBytes(32), "c1"), /MESSAGE_TOO_LARGE/);
});
