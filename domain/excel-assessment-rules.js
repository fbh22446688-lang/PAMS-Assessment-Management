"use strict";

function safeNonNegativeInteger(value, field) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(field + " must be a non-negative safe integer.");
  }
  return value;
}

/**
 * Rounds an amount stored in AFN pul to the nearest whole AFN.
 * 1 AFN = 100 pul. Exact half-AFN ties round upward (half-up).
 */
function roundPulToNearestAfn(amountPul) {
  const pul = safeNonNegativeInteger(amountPul, "amountPul");
  const afn = Math.floor((pul + 50) / 100);
  if (!Number.isSafeInteger(afn)) throw new RangeError("Rounded AFN amount is too large.");
  return { amountAfn: afn, amountPul: afn * 100, roundingMode: "nearest_half_up" };
}

/** Fixed fee charged for each vehicle. The caller supplies the approved fee. */
function calculatePerVehicleFee({ amountPerVehiclePul, vehicleCount }) {
  const unit = safeNonNegativeInteger(amountPerVehiclePul, "amountPerVehiclePul");
  const count = safeNonNegativeInteger(vehicleCount, "vehicleCount");
  if (count < 1 || count > 1000) throw new RangeError("vehicleCount must be between 1 and 1000.");
  const total = unit * count;
  if (!Number.isSafeInteger(total)) throw new RangeError("Total vehicle fee exceeds the safe integer range.");
  return {
    amountPerVehiclePul: unit,
    vehicleCount: count,
    totalAmountPul: total,
    totalAmountAfn: total / 100
  };
}

/**
 * Electronic fee 49 is intentionally selectable. Amounts are supplied by the
 * approved fee configuration; this module does not assume workbook sample
 * amounts are legally active.
 */
function calculateSelectableElectronicFee({ selection, formAmountPul, attachmentAmountPul }) {
  const allowed = new Set(["none", "form", "attachment", "both"]);
  if (!allowed.has(selection)) throw new TypeError("selection must be none, form, attachment, or both.");
  const form = safeNonNegativeInteger(formAmountPul, "formAmountPul");
  const attachment = safeNonNegativeInteger(attachmentAmountPul, "attachmentAmountPul");
  const includeForm = selection === "form" || selection === "both";
  const includeAttachment = selection === "attachment" || selection === "both";
  const total = (includeForm ? form : 0) + (includeAttachment ? attachment : 0);
  if (!Number.isSafeInteger(total)) throw new RangeError("Electronic fee total exceeds the safe integer range.");
  return {
    selection,
    formIncluded: includeForm,
    attachmentIncluded: includeAttachment,
    formAmountPul: includeForm ? form : 0,
    attachmentAmountPul: includeAttachment ? attachment : 0,
    totalAmountPul: total
  };
}

/**
 * Elapsed calendar days between two ISO Gregorian dates (YYYY-MM-DD).
 * The UI must normalize displayed Jalali dates to ISO Gregorian dates before
 * calling this function. The end date is not counted inclusively.
 */
function calculateCalendarDayDifference({ startDate, endDate }) {
  function parseIsoDate(value, field) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      throw new TypeError(field + " must use YYYY-MM-DD Gregorian format.");
    }
    const [year, month, day] = value.split("-").map(Number);
    const timestamp = Date.UTC(year, month - 1, day);
    const date = new Date(timestamp);
    if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
      throw new RangeError(field + " is not a valid calendar date.");
    }
    return timestamp;
  }
  const start = parseIsoDate(startDate, "startDate");
  const end = parseIsoDate(endDate, "endDate");
  const days = (end - start) / 86400000;
  if (!Number.isInteger(days) || days < 0) {
    throw new RangeError("endDate must be on or after startDate.");
  }
  return days;
}

module.exports = {
  roundPulToNearestAfn,
  calculatePerVehicleFee,
  calculateSelectableElectronicFee,
  calculateCalendarDayDifference
};
