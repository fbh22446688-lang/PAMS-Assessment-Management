"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const {createDeviceIdentity,createPairingRequest} = require("../domain/device-pairing");
const {initializeDatabase,closeDatabase,registerPendingDevice,consumeDeviceChallenge,listTrustedDevices,approveTrustedDevice,revokeTrustedDevice} = require("../desktop/database");

test("device registry persists pending peers, consumes challenges once, approves by exact fingerprint and revokes",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-device-registry-")); let db;
 try {
  db=initializeDatabase(folder);
  const employeeId="registry-employee";
  db.prepare("INSERT INTO employees (id,personnel_code,full_name) VALUES (?,?,?)").run(employeeId,"REG-001","مدیر آزمایشی");
  db.prepare("INSERT INTO users (id,employee_id,username,password_hash) VALUES (?,?,?,?)").run("registry-admin",employeeId,"registry-admin","test-hash");
  const identity=createDeviceIdentity("office-device-01");
  const request=createPairingRequest(identity);
  const pending=registerPendingDevice(db,request,"دستگاه دفتر آزمایشی","registry-admin");
  assert.equal(pending.status,"pending");
  assert.equal(listTrustedDevices(db).length,1);
  assert.equal(listTrustedDevices(db)[0].fingerprint,request.fingerprint);
  assert.equal(consumeDeviceChallenge(db,identity.deviceId,request.challenge).deviceId,identity.deviceId);
  assert.throws(()=>consumeDeviceChallenge(db,identity.deviceId,request.challenge),/REPLAYED/);
  assert.throws(()=>approveTrustedDevice(db,identity.deviceId,Array(16).fill("0000").join("-"), "registry-admin"),/NOT_PENDING|FINGERPRINT/);
  assert.equal(approveTrustedDevice(db,identity.deviceId,request.fingerprint,"registry-admin").status,"paired");
  assert.equal(revokeTrustedDevice(db,identity.deviceId,"registry-admin","دستگاه از چرخه خارج شد").status,"revoked");
  assert.throws(()=>approveTrustedDevice(db,identity.deviceId,request.fingerprint,"registry-admin"),/NOT_PENDING/);
  const actions=db.prepare("SELECT action FROM audit_events WHERE entity_type='device' ORDER BY rowid").all().map(x=>x.action);
  assert.deepEqual(actions,["device.pairing.request","device.pairing.approve","device.pairing.revoke"]);
  const pairingActor=db.prepare("SELECT actor_user_id FROM audit_events WHERE action='device.pairing.request'").get();assert.equal(pairingActor.actor_user_id,"registry-admin");
 } finally { if(db)closeDatabase(db); fs.rmSync(folder,{recursive:true,force:true}); }
});
test("device registry rejects invalid signatures and duplicate device identities",()=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),"pams-device-invalid-")); let db;
 try {
  db=initializeDatabase(folder);
  const identity=createDeviceIdentity("office-device-02"); const request=createPairingRequest(identity);
  assert.throws(()=>registerPendingDevice(db,{...request,challenge:"tampered"},"نام"),/INVALID_PAIRING_REQUEST|SIGNATURE_INVALID/);
  registerPendingDevice(db,request,"نام");
  assert.throws(()=>registerPendingDevice(db,request,"نام دوم"),/ALREADY_REGISTERED/);
 } finally { if(db)closeDatabase(db); fs.rmSync(folder,{recursive:true,force:true}); }
});
