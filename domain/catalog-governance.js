"use strict";
const ROUNDING_MODES = new Set(["exact", "down", "up", "half_up"]);
function validateRuleApproval(rule, approval) {
  const errors = [];
  if (!rule || typeof rule !== "object" || Array.isArray(rule)) return { valid: false, errors: ["INVALID_RULE"] };
  if (!approval || typeof approval !== "object" || Array.isArray(approval)) return { valid: false, errors: ["INVALID_APPROVAL"] };
  if (!rule.feeId || typeof rule.feeId !== "string") errors.push("FEE_ID_REQUIRED");
  if (["incomplete", "conflict_requires_resolution"].includes(rule.state)) errors.push("RULE_NOT_APPROVABLE");
  if (rule.state !== "needs_approval") errors.push("RULE_NOT_IN_REVIEW_STATE");
  for (const [key, code] of [["approverId","APPROVER_ID_REQUIRED"],["approverName","APPROVER_NAME_REQUIRED"],["approvalReference","APPROVAL_REFERENCE_REQUIRED"],["sourceReference","SOURCE_REFERENCE_REQUIRED"],["taxBaseDefinition","TAX_BASE_REQUIRED"],["unitDefinition","UNIT_REQUIRED"]]) {
    if (typeof approval[key] !== "string" || !approval[key].trim()) errors.push(code);
  }
  if (typeof approval.effectiveFrom !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(approval.effectiveFrom) || Number.isNaN(Date.parse(approval.effectiveFrom + "T00:00:00Z")) || new Date(approval.effectiveFrom + "T00:00:00Z").toISOString().slice(0,10) !== approval.effectiveFrom) errors.push("EFFECTIVE_DATE_INVALID");
  if (!ROUNDING_MODES.has(approval.roundingMode)) errors.push("ROUNDING_MODE_INVALID");
  const hasRate = Number.isFinite(rule.ratePercent) && rule.ratePercent >= 0;
  const hasFixed = Number.isSafeInteger(rule.fixedAmountAfn) && rule.fixedAmountAfn >= 0;
  const hasCategoryAmounts = rule.unit === "category_dependent" && Number.isSafeInteger(rule.localAmountAfn) && rule.localAmountAfn >= 0 && Number.isSafeInteger(rule.foreignAmountAfn) && rule.foreignAmountAfn >= 0;\n  if (!hasRate && !hasFixed && !hasCategoryAmounts) errors.push("RULE_AMOUNT_OR_RATE_MISSING");
  if (rule.unit === "category_dependent" && (!Number.isSafeInteger(rule.localAmountAfn) || !Number.isSafeInteger(rule.foreignAmountAfn))) errors.push("CATEGORY_AMOUNTS_INVALID");
  if (rule.feeId === "other-excel-tire-pair" && Number(rule.quantity) * Number(rule.fixedAmountAfn) !== Number(rule.sampleAmountAfn)) errors.push("SAMPLE_AMOUNT_CONFLICT_UNRESOLVED");
  return { valid: errors.length === 0, errors };
}
function createApprovedRuleSnapshot(rule, approval) {
  const result = validateRuleApproval(rule, approval);
  if (!result.valid) { const error = new Error("RULE_APPROVAL_VALIDATION_FAILED"); error.code = error.message; error.details = result.errors; throw error; }
  return Object.freeze({ ...JSON.parse(JSON.stringify(rule)), state: "approved_snapshot", approval: Object.freeze({
    approverId: approval.approverId.trim(), approverName: approval.approverName.trim(),
    approvalReference: approval.approvalReference.trim(), sourceReference: approval.sourceReference.trim(),
    effectiveFrom: approval.effectiveFrom, taxBaseDefinition: approval.taxBaseDefinition.trim(),
    unitDefinition: approval.unitDefinition.trim(), roundingMode: approval.roundingMode, approvedAt: approval.approvedAt || null
  }) });
}
module.exports = { validateRuleApproval, createApprovedRuleSnapshot, ROUNDING_MODES };
