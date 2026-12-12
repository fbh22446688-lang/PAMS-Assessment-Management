"use strict";

/**
 * Compare already-approved fee calculations with amounts previously collected.
 * All amounts are integer AFN pul (1 AFN = 100 pul). This module deliberately
 * does not calculate tariff rates or choose legal tax bases.
 */

function amount(value, field) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(field + " must be a non-negative safe integer in pul.");
  }
  return value;
}

function uniqueMap(rows, keyName, label) {
  const map = new Map();
  for (const row of rows) {
    const key = String(row?.[keyName] ?? "").trim();
    if (!key) throw new TypeError(label + " requires " + keyName + ".");
    if (map.has(key)) throw new TypeError("Duplicate " + label + ": " + key);
    map.set(key, row);
  }
  return map;
}

function compareFeeLines(collectedLines, approvedLines) {
  if (!Array.isArray(collectedLines) || !Array.isArray(approvedLines)) {
    throw new TypeError("Both collectedLines and approvedLines must be arrays.");
  }
  const collected = uniqueMap(collectedLines, "feeId", "collected fee");
  const approved = uniqueMap(approvedLines, "feeId", "approved fee");
  const ids = [...new Set([...collected.keys(), ...approved.keys()])].sort();
  const lines = [];
  let underchargedPul = 0;
  let overchargedPul = 0;
  let collectedTotalPul = 0;
  let approvedTotalPul = 0;
  let complete = true;

  for (const feeId of ids) {
    const oldLine = collected.get(feeId);
    const newLine = approved.get(feeId);
    const template = newLine || oldLine;
    const missing = !oldLine || !newLine ||
      oldLine.amountPul === undefined || oldLine.amountPul === null ||
      newLine.amountPul === undefined || newLine.amountPul === null;

    if (missing) {
      complete = false;
      lines.push({
        feeId,
        feeCode: String(template.feeCode ?? ""),
        feeName: String(template.feeName ?? ""),
        status: "incomplete",
        collectedPul: Number.isSafeInteger(oldLine?.amountPul) ? oldLine.amountPul : null,
        approvedPul: Number.isSafeInteger(newLine?.amountPul) ? newLine.amountPul : null,
        differencePul: null,
        reason: "معلومات یکی از دو طرف مقایسه موجود یا معتبر نیست."
      });
      continue;
    }

    const collectedPul = amount(oldLine.amountPul, "collected amount");
    const approvedPul = amount(newLine.amountPul, "approved amount");
    const delta = approvedPul - collectedPul;
    const status = delta > 0 ? "undercharged" : delta < 0 ? "overcharged" : "equal";
    const under = Math.max(delta, 0);
    const over = Math.max(-delta, 0);
    underchargedPul += under;
    overchargedPul += over;
    collectedTotalPul += collectedPul;
    approvedTotalPul += approvedPul;
    lines.push({
      feeId,
      feeCode: String(newLine.feeCode ?? oldLine.feeCode ?? ""),
      feeName: String(newLine.feeName ?? oldLine.feeName ?? ""),
      status,
      collectedPul,
      approvedPul,
      differencePul: Math.abs(delta),
      underchargedPul: under,
      overchargedPul: over,
      basis: newLine.basis ?? null,
      rate: newLine.rate ?? null,
      sourceReference: newLine.sourceReference ?? null,
      reason: String(newLine.reason ?? "")
    });
  }

  return {
    status: complete ? "pending_authorized_review" : "incomplete",
    complete,
    currency: "AFN",
    unit: "pul",
    collectedTotalPul,
    approvedTotalPul,
    underchargedPul,
    overchargedPul,
    netDifferencePul: approvedTotalPul - collectedTotalPul,
    lines
  };
}

function compareAssessmentItems(items) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new TypeError("At least one assessment item is required.");
  }
  const itemMap = uniqueMap(items, "itemId", "assessment item");
  const results = [];
  let complete = true;
  let underchargedPul = 0;
  let overchargedPul = 0;

  for (const [itemId, item] of itemMap) {
    const comparison = compareFeeLines(item.collectedLines, item.approvedLines);
    if (!comparison.complete) complete = false;
    underchargedPul += comparison.underchargedPul;
    overchargedPul += comparison.overchargedPul;
    results.push({
      itemId,
      tariffCode: String(item.tariffCode ?? ""),
      description: String(item.description ?? ""),
      comparison
    });
  }

  return {
    status: complete ? "pending_authorized_review" : "incomplete",
    complete,
    currency: "AFN",
    unit: "pul",
    underchargedPul,
    overchargedPul,
    netDifferencePul: underchargedPul - overchargedPul,
    items: results,
    legalEffect: "informational_only_until_authorized_validation"
  };
}

if (typeof module !== "undefined" && module.exports) module.exports = { compareFeeLines, compareAssessmentItems };
if (typeof window !== "undefined") window.PAMSDutyComparison = { compareFeeLines, compareAssessmentItems };
