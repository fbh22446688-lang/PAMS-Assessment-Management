"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const app=fs.readFileSync(path.join(__dirname,"..","app.js"),"utf8");
const main=fs.readFileSync(path.join(__dirname,"..","desktop","main.js"),"utf8");
const preload=fs.readFileSync(path.join(__dirname,"..","desktop","preload.js"),"utf8");

test("employee and payment screens use SQLite APIs in desktop mode",()=>{
 assert.match(app,/async function renderPayments\(\)/);
 assert.match(app,/await window\.pamsDesktop\.savePayment\(record\)/);
 assert.match(app,/await window\.pamsDesktop\.reportPaymentToCenter\(id\)/);
 assert.match(app,/async function renderEmployees\(\)/);
 assert.match(app,/await window\.pamsDesktop\.saveEmployee\(item\)/);
 assert.match(app,/await window\.pamsDesktop\.setEmployeeActive\(\{id:x\.id,isActive\}\)/);
 assert.match(app,/async function loadPaymentsFromStore/);
 assert.match(app,/async function loadEmployeesFromStore/);
});
test("legacy import is admin-only and exposed through a narrow preload method",()=>{
 assert.match(main,/pams:legacy:import-employee-payments/);
 assert.match(main,/session\.role!==["']admin["']/);
 assert.match(preload,/importLegacyEmployeePaymentRecords: \(payload\)/);
});

test("employee editor exposes account linking and main process limits it to administrators",()=>{
 assert.match(app,/e-linked-user/);
 assert.match(app,/linkedAccounts\.map/);
 assert.match(app,/linkedUserId:/);
 assert.match(main,/needsLinkedAccountAdmin/);
 assert.match(main,/needsLinkedAccountAdmin\?requireAdmin\(event\)/);
 assert.match(main,/saveEmployeeAndSyncUserPermissions\(database,input,actor\.id\)/);
});

test("deactivating a linked employee requires administrator approval and revokes sessions",()=>{
 assert.match(main,/existing\.linkedUserId\?requireAdmin\(event\):requirePermission\(event,"employees\.deactivate"\)/);
 assert.match(main,/if\(!input\.isActive&&existing\.linkedUserId\)revokeSessionsForUser\(existing\.linkedUserId\)/);
});
