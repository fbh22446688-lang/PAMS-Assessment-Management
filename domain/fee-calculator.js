"use strict";

function safeInteger(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError(name + " must be a non-negative safe integer.");
  return BigInt(value);
}

function divideRounded(numerator, denominator, mode) {
  const q = numerator / denominator;
  const r = numerator % denominator;
  if (r === 0n) return q;
  if (mode === "down") return q;
  if (mode === "up") return q + 1n;
  if (mode === "half_up") return (r * 2n >= denominator) ? q + 1n : q;
  if (mode === "exact") throw new RangeError("Calculation is not exact under the selected rule.");
  throw new TypeError("Unsupported rounding mode.");
}

function toSafeNumber(value, label) {
  if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError(label + " exceeds the safe integer range.");
  return Number(value);
}

/**
 * Generic percentage calculation. The caller must supply the legally approved
 * base and rate. rateBasisPoints: 10000 = 100%; amounts are AFN pul.
 */
function calculatePercentageFee({ basePul, rateBasisPoints, roundingMode = "half_up" }) {
  const base = safeInteger(basePul, "basePul");
  const rate = safeInteger(rateBasisPoints, "rateBasisPoints");
  if (rate > 1000000n) throw new RangeError("Rate is outside the supported safety limit.");
  const amount = divideRounded(base * rate, 10000n, roundingMode);
  return {
    amountPul: toSafeNumber(amount, "Fee amount"),
    basePul: toSafeNumber(base, "Base amount"),
    rateBasisPoints: toSafeNumber(rate, "Rate"),
    roundingMode
  };
}

/**
 * Generic per-unit fixed fee. quantityScaled / quantityScale is the exact
 * quantity; e.g. 1250 / 1000 represents 1.25 units.
 */
function calculatePerUnitFee({ unitAmountPul, quantityScaled, quantityScale = 1, roundingMode = "exact" }) {
  const unit = safeInteger(unitAmountPul, "unitAmountPul");
  const quantity = safeInteger(quantityScaled, "quantityScaled");
  const scale = safeInteger(quantityScale, "quantityScale");
  if (scale === 0n) throw new RangeError("quantityScale must be greater than zero.");
  const amount = divideRounded(unit * quantity, scale, roundingMode);
  return {
    amountPul: toSafeNumber(amount, "Fee amount"),
    unitAmountPul: toSafeNumber(unit, "Unit amount"),
    quantityScaled: toSafeNumber(quantity, "Quantity"),
    quantityScale: toSafeNumber(scale, "Quantity scale"),
    roundingMode
  };
}

module.exports = { calculatePercentageFee, calculatePerUnitFee };
