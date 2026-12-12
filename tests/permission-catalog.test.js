"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const {PERMISSIONS,PERMISSION_KEYS}=require("../domain/permission-catalog");
test("permission catalog has unique module-qualified keys and labels",()=>{
 assert.ok(PERMISSIONS.length>=70);
 assert.equal(PERMISSION_KEYS.size,PERMISSIONS.length);
 for(const permission of PERMISSIONS){
  assert.match(permission.key,/^[a-z_]+\.[a-z_]+$/);
  assert.ok(permission.label.length>0);
  assert.ok(permission.module.length>0);
 }
});
test("catalog includes all core modules and messaging/device governance",()=>{
 for(const key of ["dashboard.view","declarations.approve","assessment.finalize","companies.create","violations.confirm","payments.create","employees.permissions","reports.export","tasks.assign","audit.users","users.create","messaging.send_private","activity.view_live","sync.approve_device","settings.formulas"])assert.ok(PERMISSION_KEYS.has(key),key);
});
