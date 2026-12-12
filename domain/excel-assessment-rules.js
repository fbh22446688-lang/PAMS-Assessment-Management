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
  const afnBig = (BigInt(pul) + 50n) / 100n;
  const roundedPulBig = afnBig * 100n;
  if (roundedPulBig > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError("Rounded AFN amount exceeds the safe integer range.");
  return { amountAfn: Number(afnBig), amountPul: Number(roundedPulBig), roundingMode: "nearest_half_up" };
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

/** Fixed fee multiplied by a declared unit quantity (for example, tire pairs). */
function calculatePerUnitFee({ amountPerUnitPul, quantity, field = "quantity" }) {
  const unit = safeNonNegativeInteger(amountPerUnitPul, "amountPerUnitPul");
  const count = safeNonNegativeInteger(quantity, field);
  if (count > 10000) throw new RangeError(field + " must not exceed 10000.");
  const total = unit * count;
  if (!Number.isSafeInteger(total)) throw new RangeError("Per-unit fee total exceeds the safe integer range.");
  return { amountPerUnitPul: unit, quantity: count, totalAmountPul: total, totalAmountAfn: total / 100 };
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
 * Solar Hijri/Jalali conversion. The workbook uses YYYY/M/D dates.
 * The break-year algorithm validates leap years and converts to UTC days.
 */
const JALALI_BREAKS = [-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324, 2394, 2456, 3178];
function floorDiv(a, b) { return Math.floor(a / b); }
function positiveMod(a, b) { return a - Math.floor(a / b) * b; }

function jalaliYearInfo(jy) {
  if (!Number.isInteger(jy) || jy < JALALI_BREAKS[0] || jy >= JALALI_BREAKS[JALALI_BREAKS.length - 1]) {
    throw new RangeError("Jalali year is outside the supported conversion range.");
  }
  const gy = jy + 621;
  let leapJ = -14;
  let jp = JALALI_BREAKS[0];
  let jm = 0;
  let jump = 0;
  for (let i = 1; i < JALALI_BREAKS.length; i++) {
    jm = JALALI_BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ += floorDiv(jump, 33) * 8 + floorDiv(positiveMod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;
  leapJ += floorDiv(n, 33) * 8 + floorDiv(positiveMod(n, 33) + 3, 4);
  if (positiveMod(jump, 33) === 4 && jump - n === 4) leapJ += 1;
  const leapG = floorDiv(gy, 4) - floorDiv((floorDiv(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + floorDiv(jump + 4, 33) * 33;
  let leap = positiveMod(positiveMod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;
  return { gy, march, leap };
}

function normalizeDateDigits(value) {
  return String(value).replace(/[۰-۹٠-٩]/g, digit => {
    const code=digit.charCodeAt(0);
    return String(code-(code>=0x06f0&&code<=0x06f9?0x06f0:0x0660));
  });
}
function jalaliDateToTimestamp(value, field) {
  const normalized=typeof value==="string"?normalizeDateDigits(value.trim()):value;
  if (typeof normalized !== "string" || !/^\d{3,4}\/\d{1,2}\/\d{1,2}$/.test(normalized)) {
    throw new TypeError(field + " must use Solar Hijri YYYY/M/D format.");
  }
  const [jy, jm, jd] = normalized.split("/").map(Number);
  if (jm < 1 || jm > 12) throw new RangeError(field + " has an invalid Jalali month.");
  const yearInfo = jalaliYearInfo(jy);
  const monthLength = jm <= 6 ? 31 : jm <= 11 ? 30 : (yearInfo.leap === 0 ? 30 : 29);
  if (jd < 1 || jd > monthLength) throw new RangeError(field + " has an invalid Jalali day.");
  const daysBeforeMonth = jm <= 6 ? (jm - 1) * 31 : 186 + (jm - 7) * 30;
  return Date.UTC(yearInfo.gy, 2, yearInfo.march + daysBeforeMonth + jd - 1);
}

function gregorianDateToTimestamp(value, field) {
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

/**
 * Elapsed calendar days. Defaults to Solar Hijri (YYYY/M/D), matching the
 * uploaded workbook. Gregorian ISO dates require calendar:"gregorian".
 * The exit date is not counted inclusively.
 */
function calculateCalendarDayDifference({ startDate, endDate, calendar = "jalali" }) {
  const parse = calendar === "jalali" ? jalaliDateToTimestamp :
    calendar === "gregorian" ? gregorianDateToTimestamp : null;
  if (!parse) throw new TypeError("calendar must be jalali or gregorian.");
  const start = parse(startDate, "startDate");
  const end = parse(endDate, "endDate");
  const days = (end - start) / 86400000;
  if (!Number.isInteger(days) || days < 0) {
    throw new RangeError("endDate must be on or after startDate.");
  }
  return days;
}

/**
 * Daily land fee: approved item-product base × approved daily percentage ×
 * elapsed calendar days. Rate and base are supplied by an approved rule set;
 * no workbook sample rate is hardcoded. Result is rounded to nearest AFN.
 */
function calculateLandFee({ basePul, dailyRateBasisPoints, startDate, endDate, calendar = "jalali", exemptDays = 0 }) {
  const base = BigInt(safeNonNegativeInteger(basePul, "basePul"));
  const rate = BigInt(safeNonNegativeInteger(dailyRateBasisPoints, "dailyRateBasisPoints"));
  if (rate > 1000000n) throw new RangeError("dailyRateBasisPoints is outside the supported safety limit.");
  const calendarDays = calculateCalendarDayDifference({ startDate, endDate, calendar });
  const exempt = safeNonNegativeInteger(exemptDays, "exemptDays");
  if (exempt > calendarDays) throw new RangeError("exemptDays cannot exceed elapsed calendar days.");
  const chargeableDays = calendarDays - exempt;
  const numerator = base * rate * BigInt(chargeableDays);
  const denominator = 10000n;
  const roundedAfn = (numerator + denominator * 50n) / (denominator * 100n);
  const amountPul = roundedAfn * 100n;
  if (amountPul > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError("Land fee exceeds the safe integer range.");
  return {
    basePul: Number(base),
    dailyRateBasisPoints: Number(rate),
    calendarDays,
    exemptDays: exempt,
    chargeableDays,
    amountPul: Number(amountPul),
    amountAfn: Number(roundedAfn),
    roundingMode: "nearest_half_up"
  };
}

function normalizeComparisonText(value, field, maxLength = 100) {
  const text = String(value ?? "").trim();
  if (!text || text.length > maxLength) throw new TypeError(field + " is required and must be at most " + maxLength + " characters.");
  return text;
}
function comparisonNumber(value, field) {
  if (value === "" || value === null || value === undefined) throw new TypeError(field + " is required.");
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > 1000000000) throw new TypeError(field + " must be a non-negative valid number.");
  return number;
}
function calculateHscTscComparison(input) {
  const type = input.violationType || "none";
  if (!["none", "other", "hsc", "tsc"].includes(type)) throw new TypeError("violationType must be none, other, hsc, or tsc.");
  if (type !== "hsc" && type !== "tsc") return { violationType: type, applicable: false, processed: null, reviewed: null, differences: null };
  const side = (prefix) => ({
    tariffCode: normalizeComparisonText(input[prefix + "TariffCode"], prefix + "TariffCode", 32),
    tc: normalizeComparisonText(input[prefix + "Tc"], prefix + "Tc", 32),
    percentage: comparisonNumber(input[prefix + "Percentage"], prefix + "Percentage"),
    price: comparisonNumber(input[prefix + "Price"], prefix + "Price")
  });
  const processed = side("processed");
  const reviewed = side("reviewed");
  return {
    violationType: type,
    applicable: true,
    processed,
    reviewed,
    differences: {
      tariffCodeMatch: processed.tariffCode.toUpperCase() === reviewed.tariffCode.toUpperCase(),
      tcMatch: processed.tc.toUpperCase() === reviewed.tc.toUpperCase(),
      percentage: reviewed.percentage - processed.percentage,
      price: reviewed.price - processed.price
    }
  };
}

function calculateAssessmentFeeData(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new TypeError("assessment fee data is required.");
  const wholeAfn = (value, field) => {
    if (!Number.isSafeInteger(value) || value < 0) throw new TypeError(field + " must be a non-negative whole AFN amount.");
    return value;
  };
  const hscTscComparison = calculateHscTscComparison(input);
  const vehicleCount = safeNonNegativeInteger(input.vehicleCount, "vehicleCount");
  if (vehicleCount < 1 || vehicleCount > 1000) throw new RangeError("vehicleCount must be between 1 and 1000.");
  const scaleFeeAfn = wholeAfn(input.scaleFeeAfn, "scaleFeeAfn");
  const wireSealFeeAfn = wholeAfn(input.wireSealFeeAfn, "wireSealFeeAfn");
  const soilFeeAfn = wholeAfn(input.soilFeeAfn, "soilFeeAfn");
  const formFeeAfn = wholeAfn(input.formFeeAfn, "formFeeAfn");
  const attachmentFeeAfn = wholeAfn(input.attachmentFeeAfn, "attachmentFeeAfn");
  const landBaseAfn = wholeAfn(input.landBaseAfn, "landBaseAfn");
  const t1Count = safeNonNegativeInteger(input.t1Count ?? 0, "t1Count");
  if (t1Count > 1000) throw new RangeError("t1Count must be between 0 and 1000.");
  const t1ServiceFeeAfn = wholeAfn(input.t1ServiceFeeAfn ?? 0, "t1ServiceFeeAfn");
  if (t1ServiceFeeAfn > 0 && t1Count === 0) throw new RangeError("t1Count is required when a T1 service fee is entered.");
  const educationAidFeeAfn = wholeAfn(input.educationAidFeeAfn ?? 0, "educationAidFeeAfn");
  const tirePairCount = safeNonNegativeInteger(input.tirePairCount ?? 0, "tirePairCount");
  const tirePairFeeAfn = wholeAfn(input.tirePairFeeAfn ?? 0, "tirePairFeeAfn");
  const ratePercent = input.landDailyRatePercent;
  if (typeof ratePercent !== "number" || !Number.isFinite(ratePercent) || ratePercent < 0 || ratePercent > 100) {
    throw new TypeError("landDailyRatePercent must be between 0 and 100.");
  }
  const rateBasisPoints = Math.round(ratePercent * 100);
  if (Math.abs(rateBasisPoints / 100 - ratePercent) > 1e-8) {
    throw new RangeError("Daily percentage must be entered in increments of 0.01 percent.");
  }
  const soilType = input.soilType;
  if (!["none", "local", "foreign"].includes(soilType)) throw new TypeError("soilType must be none, local, or foreign.");
  if (input.electronicSelection && !["none", "form", "attachment", "both"].includes(input.electronicSelection)) {
    throw new TypeError("Invalid electronic fee selection.");
  }
  const electronicSelection = input.electronicSelection || "none";
  const scale = calculatePerVehicleFee({ amountPerVehiclePul: scaleFeeAfn * 100, vehicleCount });
  const wireSeal = calculatePerVehicleFee({ amountPerVehiclePul: wireSealFeeAfn * 100, vehicleCount });
  const soil = calculatePerVehicleFee({ amountPerVehiclePul: (soilType === "none" ? 0 : soilFeeAfn) * 100, vehicleCount });
  const t1Service = t1Count === 0
    ? { amountPerT1Pul: t1ServiceFeeAfn * 100, t1Count: 0, totalAmountPul: 0, totalAmountAfn: 0 }
    : { ...calculatePerVehicleFee({ amountPerVehiclePul: t1ServiceFeeAfn * 100, vehicleCount: t1Count }), amountPerT1Pul: t1ServiceFeeAfn * 100, t1Count };
  const educationAid = { amountPerDeclarationPul: educationAidFeeAfn * 100, declarationCount: 1, totalAmountPul: educationAidFeeAfn * 100, totalAmountAfn: educationAidFeeAfn };
  const tirePairs = calculatePerUnitFee({ amountPerUnitPul: tirePairFeeAfn * 100, quantity: tirePairCount, field: "tirePairCount" });
  const electronic = calculateSelectableElectronicFee({
    selection: electronicSelection,
    formAmountPul: formFeeAfn * 100,
    attachmentAmountPul: attachmentFeeAfn * 100
  });
  const startDate = String(input.t1StartDate || "").trim();
  const endDate = String(input.t1EndDate || "").trim();
  const exemptDays = safeNonNegativeInteger(input.exemptDays ?? 0, "exemptDays");
  const hasLandInputs = landBaseAfn > 0 || ratePercent > 0;
  let t1CalendarDays = null;
  if (startDate && endDate) {
    t1CalendarDays = calculateCalendarDayDifference({ startDate, endDate, calendar: "jalali" });
    if (exemptDays > t1CalendarDays) throw new RangeError("exemptDays cannot exceed elapsed calendar days.");
  } else if (hasLandInputs) {
    throw new Error("Both T1 dates, land base and daily rate are required for land fee calculation.");
  } else if (endDate && !startDate) {
    throw new Error("T1 registration date is required when an exit date is entered.");
  } else if (exemptDays > 0) {
    throw new Error("T1 dates are required when exempt days are entered.");
  }
  let land = null;
  if (hasLandInputs) {
    if (!landBaseAfn || !ratePercent) {
      throw new Error("Both T1 dates, land base and daily rate are required for land fee calculation.");
    }
    land = calculateLandFee({
      basePul: landBaseAfn * 100,
      dailyRateBasisPoints: rateBasisPoints,
      startDate,
      endDate,
      calendar: "jalali",
      exemptDays
    });
  }
  const totalAmountPul = scale.totalAmountPul + wireSeal.totalAmountPul +
    soil.totalAmountPul + t1Service.totalAmountPul + educationAid.totalAmountPul +
    tirePairs.totalAmountPul + electronic.totalAmountPul + (land ? land.amountPul : 0);
  if (!Number.isSafeInteger(totalAmountPul)) throw new RangeError("Assessment fee total exceeds the safe integer range.");
  return {
    vehicleCount, scaleFeeAfn, wireSealFeeAfn, soilType, soilFeeAfn,
    formFeeAfn, attachmentFeeAfn, electronicSelection,
    t1Count, t1ServiceFeeAfn, educationAidFeeAfn, tirePairCount, tirePairFeeAfn,
    violationType: hscTscComparison.violationType, hscTscComparison,
    t1StartDate: startDate, t1EndDate: endDate, t1CalendarDays, exemptDays,
    chargeableDays: t1CalendarDays === null ? null : t1CalendarDays - exemptDays,
    landBaseAfn, landDailyRatePercent: ratePercent,
    calculations: { scale, wireSeal, soil, t1Service, educationAid, tirePairs, electronic, land, totalAmountPul, totalAmountAfn: totalAmountPul / 100 }
  };
}

const excelAssessmentRules = {
  roundPulToNearestAfn,
  calculatePerVehicleFee,
  calculatePerUnitFee,
  calculateSelectableElectronicFee,
  calculateCalendarDayDifference,
  calculateLandFee,
  calculateAssessmentFeeData,
  calculateHscTscComparison
};
if (typeof module !== "undefined" && module.exports) module.exports = excelAssessmentRules;
if (typeof window !== "undefined") window.PAMSExcelAssessmentRules = excelAssessmentRules;
