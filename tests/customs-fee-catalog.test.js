"use strict";
const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,"../data/customs-fee-catalog.draft.json"),"utf8"));

test("supplied customs fee table is preserved as an inactive draft, never an active tariff",()=>{
 assert.equal(catalog.state,"draft_not_for_official_calculation");
 assert.ok(catalog.fees.length>=18);
 assert.ok(catalog.fees.every(f=>f.state!=="approved"&&f.state!=="active"));
 assert.equal(catalog.activationPolicy.requireAuthorizedApproval,true);
 assert.equal(catalog.activationPolicy.requireSourceReference,true);
});

test("duplicate fee code 45 is represented by distinct internal fee identifiers",()=>{
 const code45=catalog.fees.filter(f=>f.feeCodes.includes("45"));
 assert.equal(code45.length,2);
 assert.notEqual(code45[0].feeId,code45[1].feeId);
});

test("the eight-pairs tire discrepancy is explicitly blocked for resolution",()=>{
 const tire=catalog.fees.find(f=>f.feeId==="other-excel-tire-pair");
 assert.equal(tire.quantity* tire.fixedAmountAfn,2000);
 assert.equal(tire.sampleAmountAfn,1000);
 assert.equal(tire.state,"conflict_requires_resolution");
});

test("blank sample rows are not silently converted to zero fees",()=>{
 for(const id of ["misc-export","misc-import"]){
  const fee=catalog.fees.find(f=>f.feeId===id);
  assert.equal(fee.sampleAmountAfn,null);
  assert.equal(fee.state,"incomplete");
 }
});
