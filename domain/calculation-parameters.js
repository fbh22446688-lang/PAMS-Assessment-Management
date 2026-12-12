"use strict";

// Only input parameters are editable. Calculation algorithms remain source-controlled.
const PARAMETER_RULES = Object.freeze({
  dutyRateBps: { type: "integer", min: 0, max: 1000000, unit: "basis_points" },
  usdRateMicrosPerKg: { type: "integer", min: 0, max: 1000000000000, unit: "micro_USD_per_kg" },
  usdRateMicrosPerLiter: { type: "integer", min: 0, max: 1000000000000, unit: "micro_USD_per_liter" },
  usdRateMicrosPerUnit: { type: "integer", min: 0, max: 1000000000000, unit: "micro_USD_per_unit" },
  weightGramsPerUnit: { type: "integer", min: 0, max: 1000000000000, unit: "grams_per_unit" },
  exchangeRateMicrosAfnPerUsd: { type: "integer", min: 1, max: 1000000000000, unit: "micro_AFN_per_USD" },
  exchangeAdjustmentBps: { type: "integer", min: -100000, max: 100000, unit: "basis_points" }
});

function validateCalculationParameter(key, value) {
  const rule = PARAMETER_RULES[key];
  if (!rule) return { valid: false, code: "PARAMETER_NOT_EDITABLE" };
  if (!Number.isSafeInteger(value) || value < rule.min || value > rule.max) {
    return { valid: false, code: "PARAMETER_VALUE_OUT_OF_RANGE" };
  }
  return { valid: true, key, value, unit: rule.unit };
}

function validateParameterChange(change) {
  if (!change || typeof change !== "object" || Array.isArray(change)) return { valid: false, code: "INVALID_CHANGE" };
  const result = validateCalculationParameter(change.key, change.value);
  if (!result.valid) return result;
  if (typeof change.reason !== "string" || !change.reason.trim()) return { valid: false, code: "CHANGE_REASON_REQUIRED" };
  if (typeof change.actorId !== "string" || !change.actorId.trim()) return { valid: false, code: "ACTOR_REQUIRED" };
  if (typeof change.actorRole !== "string" || change.actorRole !== "admin") return { valid: false, code: "ADMIN_ONLY" };
  return { valid: true, ...result, reason: change.reason.trim(), actorId: change.actorId.trim() };
}

module.exports = { PARAMETER_RULES, validateCalculationParameter, validateParameterChange };
