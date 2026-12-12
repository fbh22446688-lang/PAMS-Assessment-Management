"use strict";
const crypto = require("node:crypto");
const DEVICE_ID = /^[A-Za-z0-9._:-]{1,128}$/;
function canonical(value) {
  if (value === null || typeof value === "string" || typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value))) return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (!value || typeof value !== "object") throw new Error("INVALID_PAIRING_VALUE");
  return "{" + Object.keys(value).sort().map(k => JSON.stringify(k) + ":" + canonical(value[k])).join(",") + "}";
}
function fingerprint(deviceId, signingPublicKey, exchangePublicKey) {
  const input = canonical({ deviceId, signingPublicKey, exchangePublicKey });
  return crypto.createHash("sha256").update(input).digest("hex").toUpperCase().match(/.{1,4}/g).join("-");
}
function createDeviceIdentity(deviceId) {
  if (typeof deviceId !== "string" || !DEVICE_ID.test(deviceId)) throw new Error("INVALID_DEVICE_ID");
  const signing = crypto.generateKeyPairSync("ed25519");
  const exchange = crypto.generateKeyPairSync("x25519");
  const signingPublicKey = signing.publicKey.export({type:"spki",format:"der"}).toString("base64");
  const exchangePublicKey = exchange.publicKey.export({type:"spki",format:"der"}).toString("base64");
  return Object.freeze({
    deviceId, signingPrivateKey: signing.privateKey, exchangePrivateKey: exchange.privateKey,
    signingPublicKey, exchangePublicKey,
    fingerprint: fingerprint(deviceId, signingPublicKey, exchangePublicKey)
  });
}
function createPairingRequest(identity) {
  if (!identity || !identity.signingPrivateKey || !identity.deviceId) throw new Error("DEVICE_IDENTITY_REQUIRED");
  const body = { version:1, deviceId:identity.deviceId, signingPublicKey:identity.signingPublicKey,
    exchangePublicKey:identity.exchangePublicKey, fingerprint:identity.fingerprint, challenge:crypto.randomBytes(32).toString("base64") };
  const signature = crypto.sign(null, Buffer.from(canonical(body)), identity.signingPrivateKey).toString("base64");
  return Object.freeze({...body, signature});
}
function verifyPairingRequest(request) {
  const allowed = new Set(["version","deviceId","signingPublicKey","exchangePublicKey","fingerprint","challenge","signature"]);
  if (!request || typeof request !== "object" || Array.isArray(request) || Object.keys(request).some(key=>!allowed.has(key)) || Object.keys(request).length!==7 || request.version !== 1 ||
      typeof request.deviceId !== "string" || !DEVICE_ID.test(request.deviceId) ||
      typeof request.signingPublicKey !== "string" || request.signingPublicKey.length>512 ||
      typeof request.exchangePublicKey !== "string" || request.exchangePublicKey.length>512 ||
      typeof request.challenge !== "string" || Buffer.from(request.challenge,"base64").length!==32 || Buffer.from(request.challenge,"base64").toString("base64")!==request.challenge ||
      typeof request.signature !== "string" || request.signature.length>256) throw new Error("INVALID_PAIRING_REQUEST");
  const expected = fingerprint(request.deviceId, request.signingPublicKey, request.exchangePublicKey);
  if (request.fingerprint !== expected) throw new Error("PAIRING_FINGERPRINT_MISMATCH");
  const body = {version:request.version,deviceId:request.deviceId,signingPublicKey:request.signingPublicKey,
    exchangePublicKey:request.exchangePublicKey,fingerprint:request.fingerprint,challenge:request.challenge};
  let publicKey;
  try { publicKey = crypto.createPublicKey({key:Buffer.from(request.signingPublicKey,"base64"),type:"spki",format:"der"}); if(publicKey.asymmetricKeyType!=="ed25519")throw new Error("wrong key type"); }
  catch { throw new Error("INVALID_SIGNING_PUBLIC_KEY"); }
  if (!crypto.verify(null,Buffer.from(canonical(body)),publicKey,Buffer.from(request.signature,"base64"))) throw new Error("PAIRING_SIGNATURE_INVALID");
  try { const exchangePublic=crypto.createPublicKey({key:Buffer.from(request.exchangePublicKey,"base64"),type:"spki",format:"der"}); if(exchangePublic.asymmetricKeyType!=="x25519")throw new Error("wrong key type"); }
  catch { throw new Error("INVALID_EXCHANGE_PUBLIC_KEY"); }
  return Object.freeze({...body});
}
function deriveConversationKey(identity, trustedPeer, conversationId) {
  if (!identity || !identity.exchangePrivateKey || !trustedPeer) throw new Error("PAIRING_IDENTITY_REQUIRED");
  if (typeof conversationId !== "string" || !conversationId.trim() || conversationId.length > 128) throw new Error("INVALID_CONVERSATION_ID");
  const peer = verifyPairingRequest(trustedPeer);
  if (peer.deviceId === identity.deviceId) throw new Error("CANNOT_PAIR_DEVICE_WITH_ITSELF");
  const remotePublic = crypto.createPublicKey({key:Buffer.from(peer.exchangePublicKey,"base64"),type:"spki",format:"der"});
  const shared = crypto.diffieHellman({privateKey:identity.exchangePrivateKey,publicKey:remotePublic});
  const ids = [identity.deviceId,peer.deviceId].sort();
  const salt = crypto.createHash("sha256").update("PAMS-PAIR-v1:"+conversationId).digest();
  const info = Buffer.from("PAMS-CONVERSATION-KEY-v1:"+ids.join("|"),"utf8");
  try { return Buffer.from(crypto.hkdfSync("sha256",shared,salt,info,32)); }
  finally { shared.fill(0); }
}

function serializeDeviceIdentity(identity) {
  if(!identity||!identity.signingPrivateKey||!identity.exchangePrivateKey||!identity.deviceId)throw new Error("DEVICE_IDENTITY_REQUIRED");
  return JSON.stringify({version:1,deviceId:identity.deviceId,
    signingPrivateKeyPem:identity.signingPrivateKey.export({type:"pkcs8",format:"pem"}),
    exchangePrivateKeyPem:identity.exchangePrivateKey.export({type:"pkcs8",format:"pem"})});
}
function restoreDeviceIdentity(serialized) {
  let data;try{data=typeof serialized==="string"?JSON.parse(serialized):serialized;}catch{throw new Error("INVALID_STORED_DEVICE_IDENTITY");}
  if(!data||data.version!==1||typeof data.deviceId!=="string"||!DEVICE_ID.test(data.deviceId)||typeof data.signingPrivateKeyPem!=="string"||typeof data.exchangePrivateKeyPem!=="string")throw new Error("INVALID_STORED_DEVICE_IDENTITY");
  let signingPrivateKey,exchangePrivateKey;
  try{signingPrivateKey=crypto.createPrivateKey(data.signingPrivateKeyPem);exchangePrivateKey=crypto.createPrivateKey(data.exchangePrivateKeyPem);}catch{throw new Error("INVALID_STORED_DEVICE_KEYS");}
  if(signingPrivateKey.asymmetricKeyType!=="ed25519"||exchangePrivateKey.asymmetricKeyType!=="x25519")throw new Error("INVALID_STORED_DEVICE_KEY_TYPES");
  const signingPublicKey=crypto.createPublicKey(signingPrivateKey).export({type:"spki",format:"der"}).toString("base64");
  const exchangePublicKey=crypto.createPublicKey(exchangePrivateKey).export({type:"spki",format:"der"}).toString("base64");
  return Object.freeze({deviceId:data.deviceId,signingPrivateKey,exchangePrivateKey,signingPublicKey,exchangePublicKey,fingerprint:fingerprint(data.deviceId,signingPublicKey,exchangePublicKey)});
}

module.exports = { createDeviceIdentity, createPairingRequest, verifyPairingRequest, deriveConversationKey, serializeDeviceIdentity, restoreDeviceIdentity };
