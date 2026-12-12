"use strict";
const crypto = require("node:crypto");
const PROTOCOL_VERSION = 1;
const MAX_ENVELOPE_BYTES = 256 * 1024;
const KINDS = new Set(["heartbeat", "message", "attachment_chunk", "change", "ack"]);
const DEVICE_ID = /^[A-Za-z0-9._:-]{1,128}$/;
const EVENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA256 = /^[a-f0-9]{64}$/i;
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
function stable(value) {
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") { if (!Number.isFinite(value)) throw new Error("NON_FINITE_NUMBER"); return JSON.stringify(value); }
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) throw new Error("INVALID_JSON_VALUE");
  const keys = Object.keys(value).sort();
  if (keys.some(key => ["__proto__", "constructor", "prototype"].includes(key))) throw new Error("FORBIDDEN_JSON_KEY");
  return "{" + keys.map(key => JSON.stringify(key) + ":" + stable(value[key])).join(",") + "}";
}
function assertString(value, max, code) { if (typeof value !== "string" || !value.trim() || value.length > max) throw new Error(code); }
function validatePayload(kind, payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload) || Object.getPrototypeOf(payload) !== Object.prototype) throw new Error("INVALID_PAYLOAD");
  if (Buffer.byteLength(stable(payload), "utf8") > MAX_ENVELOPE_BYTES - 4096) throw new Error("PAYLOAD_TOO_LARGE");
  if (kind === "heartbeat") { if (!["online", "idle", "offline"].includes(payload.state)) throw new Error("INVALID_HEARTBEAT_STATE"); return; }
  if (kind === "ack") { if (typeof payload.eventId !== "string" || !EVENT_ID.test(payload.eventId)) throw new Error("INVALID_ACK_EVENT_ID"); return; }
  if (kind === "message") {
    assertString(payload.conversationId, 128, "INVALID_CONVERSATION_ID");
    if (typeof payload.ciphertext !== "string" || !BASE64.test(payload.ciphertext) || !payload.ciphertext.length) throw new Error("MESSAGE_MUST_BE_ENCRYPTED");
    return;
  }
  if (kind === "attachment_chunk") {
    assertString(payload.transferId, 128, "INVALID_TRANSFER_ID");
    if (!Number.isInteger(payload.chunkIndex) || payload.chunkIndex < 0) throw new Error("INVALID_CHUNK_INDEX");
    if (!Number.isInteger(payload.chunkCount) || payload.chunkCount < 1 || payload.chunkCount > 100000 || payload.chunkIndex >= payload.chunkCount) throw new Error("INVALID_CHUNK_COUNT");
    if (typeof payload.ciphertext !== "string" || !BASE64.test(payload.ciphertext) || !payload.ciphertext.length) throw new Error("ATTACHMENT_CHUNK_MUST_BE_ENCRYPTED");
    if (typeof payload.sha256 !== "string" || !SHA256.test(payload.sha256)) throw new Error("INVALID_CHUNK_HASH");
    return;
  }
  if (kind === "change") {
    assertString(payload.entityType, 80, "INVALID_ENTITY_TYPE"); assertString(payload.entityId, 128, "INVALID_ENTITY_ID");
    if (!Number.isInteger(payload.revision) || payload.revision < 1) throw new Error("INVALID_ENTITY_REVISION");
    if (typeof payload.ciphertext !== "string" || !BASE64.test(payload.ciphertext) || !payload.ciphertext.length) throw new Error("CHANGE_MUST_BE_ENCRYPTED");
  }
}
function unsignedEnvelope(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("INVALID_ENVELOPE");
  if (input.protocolVersion !== PROTOCOL_VERSION) throw new Error("UNSUPPORTED_PROTOCOL_VERSION");
  if (!EVENT_ID.test(input.eventId || "")) throw new Error("INVALID_EVENT_ID");
  if (!DEVICE_ID.test(input.senderDeviceId || "")) throw new Error("INVALID_SENDER_DEVICE");
  if (input.recipientDeviceId !== undefined && !DEVICE_ID.test(input.recipientDeviceId || "")) throw new Error("INVALID_RECIPIENT_DEVICE");
  if (!KINDS.has(input.kind)) throw new Error("UNSUPPORTED_EVENT_KIND");
  if (!Number.isSafeInteger(input.sequence) || input.sequence < 1) throw new Error("INVALID_SEQUENCE");
  if (typeof input.createdAt !== "string" || Number.isNaN(Date.parse(input.createdAt)) || !input.createdAt.endsWith("Z")) throw new Error("INVALID_TIMESTAMP");
  validatePayload(input.kind, input.payload);
  return { protocolVersion: input.protocolVersion, eventId: input.eventId, senderDeviceId: input.senderDeviceId,
    ...(input.recipientDeviceId ? { recipientDeviceId: input.recipientDeviceId } : {}), kind: input.kind,
    sequence: input.sequence, createdAt: input.createdAt, payload: input.payload };
}
function createSignedEnvelope(input, privateKey) {
  if (!privateKey) throw new Error("SIGNING_KEY_REQUIRED");
  const body = unsignedEnvelope({ protocolVersion: PROTOCOL_VERSION, eventId: input.eventId || crypto.randomUUID(),
    senderDeviceId: input.senderDeviceId, recipientDeviceId: input.recipientDeviceId, kind: input.kind,
    sequence: input.sequence, createdAt: input.createdAt || new Date().toISOString(), payload: input.payload });
  const signature = crypto.sign(null, Buffer.from(stable(body), "utf8"), privateKey).toString("base64");
  const envelope = { ...body, signature };
  if (Buffer.byteLength(stable(envelope), "utf8") > MAX_ENVELOPE_BYTES) throw new Error("ENVELOPE_TOO_LARGE");
  return envelope;
}
function verifySignedEnvelope(envelope, publicKey) {
  if (!publicKey) throw new Error("VERIFY_KEY_REQUIRED");
  if (!envelope || typeof envelope !== "object" || Array.isArray(envelope)) throw new Error("INVALID_ENVELOPE");
  const allowed = new Set(["protocolVersion", "eventId", "senderDeviceId", "recipientDeviceId", "kind", "sequence", "createdAt", "payload", "signature"]);
  if (Object.keys(envelope).some(key => !allowed.has(key))) throw new Error("UNKNOWN_ENVELOPE_FIELD");
  const body = unsignedEnvelope(envelope);
  if (typeof envelope.signature !== "string" || !BASE64.test(envelope.signature)) throw new Error("INVALID_SIGNATURE_ENCODING");
  if (Buffer.byteLength(stable(envelope), "utf8") > MAX_ENVELOPE_BYTES) throw new Error("ENVELOPE_TOO_LARGE");
  if (!crypto.verify(null, Buffer.from(stable(body), "utf8"), publicKey, Buffer.from(envelope.signature, "base64"))) throw new Error("SIGNATURE_VERIFICATION_FAILED");
  return body;
}
module.exports = { PROTOCOL_VERSION, MAX_ENVELOPE_BYTES, createSignedEnvelope, verifySignedEnvelope };
