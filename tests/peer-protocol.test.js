"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const { PROTOCOL_VERSION, createSignedEnvelope, verifySignedEnvelope } = require("../domain/peer-protocol");
function keys() { return crypto.generateKeyPairSync("ed25519"); }
test("signed P2P message envelopes verify and preserve encrypted payloads", () => {
  const pair = keys();
  const envelope = createSignedEnvelope({ senderDeviceId:"device-A", recipientDeviceId:"device-B", kind:"message", sequence:1,
    payload:{conversationId:"conv-1",ciphertext:Buffer.from("encrypted bytes").toString("base64")} }, pair.privateKey);
  const verified = verifySignedEnvelope(envelope, pair.publicKey);
  assert.equal(verified.protocolVersion, PROTOCOL_VERSION); assert.equal(verified.senderDeviceId, "device-A");
  assert.equal(verified.payload.conversationId, "conv-1");
});
test("tampered payloads and signatures are rejected", () => {
  const pair = keys();
  const envelope = createSignedEnvelope({senderDeviceId:"device-A",kind:"heartbeat",sequence:2,payload:{state:"online"}},pair.privateKey);
  assert.throws(() => verifySignedEnvelope({...envelope,payload:{state:"offline"}},pair.publicKey),/SIGNATURE_VERIFICATION_FAILED/);
  assert.throws(() => verifySignedEnvelope(envelope,keys().publicKey),/SIGNATURE_VERIFICATION_FAILED/);
});
test("protocol rejects plaintext messages, malformed attachment chunks and invalid sequences", () => {
  const pair = keys();
  assert.throws(() => createSignedEnvelope({senderDeviceId:"device-A",kind:"message",sequence:1,payload:{conversationId:"c1",text:"secret"}},pair.privateKey),/MESSAGE_MUST_BE_ENCRYPTED/);
  assert.throws(() => createSignedEnvelope({senderDeviceId:"device-A",kind:"attachment_chunk",sequence:1,payload:{transferId:"t1",chunkIndex:0,chunkCount:1,ciphertext:"YQ==",sha256:"bad"}},pair.privateKey),/INVALID_CHUNK_HASH/);
  assert.throws(() => createSignedEnvelope({senderDeviceId:"device-A",kind:"heartbeat",sequence:0,payload:{state:"online"}},pair.privateKey),/INVALID_SEQUENCE/);
});
test("protocol rejects unknown fields and oversized payloads", () => {
  const pair = keys();
  const envelope = createSignedEnvelope({senderDeviceId:"device-A",kind:"ack",sequence:1,payload:{eventId:require("node:crypto").randomUUID()}},pair.privateKey);
  assert.throws(() => verifySignedEnvelope({...envelope,unexpected:"value"},pair.publicKey),/UNKNOWN_ENVELOPE_FIELD/);
  assert.throws(() => createSignedEnvelope({senderDeviceId:"device-A",kind:"heartbeat",sequence:2,payload:{state:"online",padding:"x".repeat(270000)}},pair.privateKey),/PAYLOAD_TOO_LARGE/);
});
