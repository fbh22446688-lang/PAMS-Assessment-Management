"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { validateRuleApproval, createApprovedRuleSnapshot } = require("../domain/catalog-governance");
const catalog = require("../data/customs-fee-catalog.draft.json");
const approval = {approverId:"reviewer-001",approverName:"مسئول صلاحیت‌دار",approvalReference:"مکتوب-آزمایشی-۱",sourceReference:"جدول تعرفه مصوب آزمایشی",effectiveFrom:"2026-12-01",taxBaseDefinition:"ارزش گمرکی طبق سند مصوب",unitDefinition:"برای هر اظهارنامه",roundingMode:"half_up"};
test("draft catalog remains inactive and incomplete/conflicting rows cannot be approved", () => {
  assert.equal(catalog.state,"draft_not_for_official_calculation");
  for (const fee of catalog.fees.filter(x=>["incomplete","conflict_requires_resolution"].includes(x.state))) {
    const result=validateRuleApproval(fee,approval);
    assert.equal(result.valid,false);
    assert.ok(result.errors.includes("RULE_NOT_APPROVABLE"));
  }
});
test("approval requires accountable reviewer, legal source, effective date, base, unit and rounding", () => {
  const fee=catalog.fees.find(x=>x.feeId==="import-export-duty");
  assert.equal(validateRuleApproval(fee,{}).valid,false);
  assert.equal(validateRuleApproval(fee,approval).valid,true);
});
test("approved snapshot preserves source rule and approval metadata without mutating draft", () => {
  const fee=catalog.fees.find(x=>x.feeId==="import-export-duty"), before=JSON.stringify(fee);
  const approved=createApprovedRuleSnapshot(fee,approval);
  assert.equal(approved.state,"approved_snapshot");
  assert.equal(approved.approval.sourceReference,approval.sourceReference);
  assert.equal(approved.ratePercent,fee.ratePercent);
  assert.equal(JSON.stringify(fee),before);
  assert.throws(()=>{approved.state="active";},TypeError);
});
test("sample tyre fee remains blocked until its quantity and amount conflict is resolved", () => {
  const fee=catalog.fees.find(x=>x.feeId==="other-excel-tire-pair");
  const result=validateRuleApproval(fee,approval);
  assert.ok(result.errors.includes("RULE_NOT_APPROVABLE"));
  assert.ok(result.errors.includes("SAMPLE_AMOUNT_CONFLICT_UNRESOLVED"));
});

test("invalid calendar dates and unsupported rounding modes are rejected", () => {
  const fee=catalog.fees.find(x=>x.feeId==="import-export-duty");
  assert.ok(validateRuleApproval(fee,{...approval,effectiveFrom:"2026-02-30"}).errors.includes("EFFECTIVE_DATE_INVALID"));
  assert.ok(validateRuleApproval(fee,{...approval,roundingMode:"bankers"}).errors.includes("ROUNDING_MODE_INVALID"));
});
test("category-dependent soil fee requires both local and foreign amounts", () => {
  const fee=catalog.fees.find(x=>x.feeId==="soil-fee");
  assert.ok(validateRuleApproval(fee,approval).errors.includes("RULE_NOT_IN_REVIEW_STATE") === false);
  const incomplete={...fee,foreignAmountAfn:null};
  assert.ok(validateRuleApproval(incomplete,approval).errors.includes("CATEGORY_AMOUNTS_INVALID"));
});
