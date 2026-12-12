"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {createDeviceIdentity,createPairingRequest,verifyPairingRequest,deriveConversationKey,serializeDeviceIdentity,restoreDeviceIdentity}=require("../domain/device-pairing");
test("device pairing requests are signed and fingerprints are stable",()=>{
 const a=createDeviceIdentity("office-A"); const request=createPairingRequest(a);
 assert.equal(verifyPairingRequest(request).deviceId,"office-A");
 assert.match(request.fingerprint,/^[A-F0-9]{4}(-[A-F0-9]{4}){15}$/);
});
test("altered pairing details and signatures are rejected",()=>{
 const a=createDeviceIdentity("office-A"); const req=createPairingRequest(a);
 assert.throws(()=>verifyPairingRequest({...req,deviceId:"office-B"}),/FINGERPRINT_MISMATCH|SIGNATURE_INVALID/);
 assert.throws(()=>verifyPairingRequest({...req,challenge:"changed"}),/INVALID_PAIRING_REQUEST|SIGNATURE_INVALID/);
});
test("both paired devices derive the same conversation key",()=>{
 const a=createDeviceIdentity("office-A"); const b=createDeviceIdentity("office-B");
 const ar=createPairingRequest(a); const br=createPairingRequest(b);
 const ka=deriveConversationKey(a,br,"conversation-7");
 const kb=deriveConversationKey(b,ar,"conversation-7");
 assert.deepEqual(ka,kb); assert.equal(ka.length,32);
 assert.notDeepEqual(ka,deriveConversationKey(a,br,"conversation-8"));
});
test("invalid and self pairing are rejected",()=>{
 const a=createDeviceIdentity("office-A");
 assert.throws(()=>createDeviceIdentity("bad device id"),/INVALID_DEVICE_ID/);
 assert.throws(()=>deriveConversationKey(a,createPairingRequest(a),"c1"),/CANNOT_PAIR_DEVICE_WITH_ITSELF/);
});

test("device identity survives encrypted-at-rest serialization and preserves its fingerprint and signing ability",()=>{
 const original=createDeviceIdentity("persistent-office-device");
 const restored=restoreDeviceIdentity(serializeDeviceIdentity(original));
 assert.equal(restored.deviceId,original.deviceId);
 assert.equal(restored.fingerprint,original.fingerprint);
 const request=createPairingRequest(restored);
 assert.equal(verifyPairingRequest(request).fingerprint,original.fingerprint);
 const peerRequest=createPairingRequest(createDeviceIdentity("peer-device"));
 assert.deepEqual(deriveConversationKey(original,peerRequest,"c1"),deriveConversationKey(restored,peerRequest,"c1"));
});
test("stored device identity rejects malformed keys and wrong key types",()=>{
 assert.throws(()=>restoreDeviceIdentity("{"),/INVALID_STORED_DEVICE_IDENTITY/);
 assert.throws(()=>restoreDeviceIdentity({version:1,deviceId:"device-1",signingPrivateKeyPem:"x",exchangePrivateKeyPem:"y"}),/INVALID_STORED_DEVICE_KEYS/);
});

test("pairing requests reject unexpected fields and malformed challenge encoding",()=>{
 const identity=createDeviceIdentity("strict-pair-device"),request=createPairingRequest(identity);
 assert.throws(()=>verifyPairingRequest({...request,unexpected:"field"}),/INVALID_PAIRING_REQUEST/);
 assert.throws(()=>verifyPairingRequest({...request,challenge:"short"}),/INVALID_PAIRING_REQUEST/);
});
