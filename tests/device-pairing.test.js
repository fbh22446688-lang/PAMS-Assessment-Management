"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {createDeviceIdentity,createPairingRequest,verifyPairingRequest,deriveConversationKey}=require("../domain/device-pairing");
test("device pairing requests are signed and fingerprints are stable",()=>{
 const a=createDeviceIdentity("office-A"); const request=createPairingRequest(a);
 assert.equal(verifyPairingRequest(request).deviceId,"office-A");
 assert.match(request.fingerprint,/^[A-F0-9]{4}(-[A-F0-9]{4}){15}$/);
});
test("altered pairing details and signatures are rejected",()=>{
 const a=createDeviceIdentity("office-A"); const req=createPairingRequest(a);
 assert.throws(()=>verifyPairingRequest({...req,deviceId:"office-B"}),/FINGERPRINT_MISMATCH|SIGNATURE_INVALID/);
 assert.throws(()=>verifyPairingRequest({...req,challenge:"changed"}),/SIGNATURE_INVALID/);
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
