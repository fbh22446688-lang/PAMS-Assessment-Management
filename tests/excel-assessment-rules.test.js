"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  roundPulToNearestAfn,
  calculatePerVehicleFee,
  calculatePerUnitFee,
  calculateSelectableElectronicFee,
  calculateCalendarDayDifference,
  calculateLandFee,
  calculateAssessmentFeeData,
  calculateHscTscComparison
} = require("../domain/excel-assessment-rules");

test("nearest whole AFN rounding uses half-up ties", () => {
  assert.deepEqual(roundPulToNearestAfn(149), { amountAfn: 1, amountPul: 100, roundingMode: "nearest_half_up" });
  assert.equal(roundPulToNearestAfn(150).amountAfn, 2);
  assert.equal(roundPulToNearestAfn(28056133).amountAfn, 280561);
  assert.equal(roundPulToNearestAfn(28056150).amountAfn, 280562);
});

test("vehicle fees multiply the approved per-vehicle amount by vehicle count", () => {
  const result = calculatePerVehicleFee({ amountPerVehiclePul: 40000, vehicleCount: 3 });
  assert.equal(result.totalAmountPul, 120000);
  assert.equal(result.totalAmountAfn, 1200);
  assert.throws(() => calculatePerVehicleFee({ amountPerVehiclePul: 400, vehicleCount: 0 }), /between 1 and 1000/);
});

test("per-unit fees multiply the operator-entered quantity", () => {
  const result = calculatePerUnitFee({ amountPerUnitPul: 25000, quantity: 8, field: "tirePairCount" });
  assert.equal(result.totalAmountAfn, 2000);
  assert.equal(result.quantity, 8);
  assert.throws(() => calculatePerUnitFee({ amountPerUnitPul: 25000, quantity: 10001 }), /10000/);
});

test("electronic fee 49 includes only the operator-selected components", () => {
  assert.equal(calculateSelectableElectronicFee({
    selection: "form", formAmountPul: 25000, attachmentAmountPul: 15000
  }).totalAmountPul, 25000);
  assert.equal(calculateSelectableElectronicFee({
    selection: "attachment", formAmountPul: 25000, attachmentAmountPul: 15000
  }).totalAmountPul, 15000);
  assert.equal(calculateSelectableElectronicFee({
    selection: "both", formAmountPul: 25000, attachmentAmountPul: 15000
  }).totalAmountPul, 40000);
  assert.equal(calculateSelectableElectronicFee({
    selection: "none", formAmountPul: 25000, attachmentAmountPul: 15000
  }).totalAmountPul, 0);
  assert.throws(() => calculateSelectableElectronicFee({
    selection: "automatic", formAmountPul: 1, attachmentAmountPul: 1
  }), /selection/);
});

test("Solar Hijri calendar difference matches the workbook date format", () => {
  assert.equal(calculateCalendarDayDifference({
    startDate: "1404/1/1", endDate: "1404/2/30"
  }), 60);
  assert.equal(calculateCalendarDayDifference({
    startDate: "۱۴۰۴/۰۱/۰۱", endDate: "۱۴۰۴/۰۲/۳۰"
  }), 60);
  assert.equal(calculateCalendarDayDifference({
    startDate: "١٤٠٤/١/١", endDate: "١٤٠٤/٢/٣٠"
  }), 60);
  assert.equal(calculateCalendarDayDifference({
    startDate: "1403/12/29", endDate: "1404/1/1"
  }), 2);
  assert.throws(() => calculateCalendarDayDifference({
    startDate: "1404/13/1", endDate: "1404/13/2"
  }), /invalid Jalali month/);
  assert.throws(() => calculateCalendarDayDifference({
    startDate: "1404/7/31", endDate: "1404/8/1"
  }), /invalid Jalali day/);
});

test("Gregorian calendar mode remains explicit and validated", () => {
  assert.equal(calculateCalendarDayDifference({
    startDate: "2024-02-28", endDate: "2024-03-01", calendar: "gregorian"
  }), 2);
  assert.throws(() => calculateCalendarDayDifference({
    startDate: "2025-02-30", endDate: "2025-03-01", calendar: "gregorian"
  }), /valid calendar date/);
  assert.throws(() => calculateCalendarDayDifference({
    startDate: "1404/1/1", endDate: "1404/2/30", calendar: "gregorian"
  }), /YYYY-MM-DD/);
  assert.throws(() => calculateCalendarDayDifference({
    startDate: "1404/1/1", endDate: "1404/2/30", calendar: "unknown"
  }), /calendar must be/);
});

test("land fee uses elapsed Solar Hijri days and caller-supplied approved rate", () => {
  const result = calculateLandFee({
    basePul: 100000,
    dailyRateBasisPoints: 50,
    startDate: "1404/1/1",
    endDate: "1404/2/30"
  });
  assert.equal(result.calendarDays, 60);
  assert.equal(result.amountAfn, 300);
  assert.equal(result.amountPul, 30000);
  assert.equal(result.dailyRateBasisPoints, 50);
  assert.throws(() => calculateLandFee({
    basePul: 100000,
    dailyRateBasisPoints: 50,
    startDate: "1404/2/30",
    endDate: "1404/1/1"
  }), /on or after/);
});

test("assessment fee bundle calculates vehicle, selectable electronic and land fees", () => {
  const result = calculateAssessmentFeeData({
    vehicleCount: 2,
    scaleFeeAfn: 400,
    wireSealFeeAfn: 150,
    soilType: "local",
    soilFeeAfn: 2500,
    formFeeAfn: 250,
    attachmentFeeAfn: 150,
    electronicSelection: "attachment",
    t1StartDate: "1404/1/1",
    t1EndDate: "1404/2/30",
    landBaseAfn: 1000,
    landDailyRatePercent: 0.5,
    t1Count: 2,
    t1ServiceFeeAfn: 1000,
    educationAidFeeAfn: 200,
    tirePairCount: 8,
    tirePairFeeAfn: 250,
    exemptDays: 10
  });
  assert.equal(result.calculations.scale.totalAmountAfn, 800);
  assert.equal(result.calculations.wireSeal.totalAmountAfn, 300);
  assert.equal(result.calculations.soil.totalAmountAfn, 5000);
  assert.equal(result.calculations.electronic.totalAmountPul, 15000);
  assert.equal(result.calculations.t1Service.totalAmountAfn, 2000);
  assert.equal(result.calculations.educationAid.totalAmountAfn, 200);
  assert.equal(result.calculations.tirePairs.totalAmountAfn, 2000);
  assert.equal(result.calculations.land.calendarDays, 60);
  assert.equal(result.calculations.land.exemptDays, 10);
  assert.equal(result.calculations.land.chargeableDays, 50);
  assert.equal(result.calculations.land.amountAfn, 250);
  assert.equal(result.calculations.totalAmountAfn, 10700);
});

test("assessment fee bundle rejects invalid rates, vehicle counts and incomplete T1 data", () => {
  const base = {
    vehicleCount: 1, scaleFeeAfn: 0, wireSealFeeAfn: 0, soilType: "none",
    soilFeeAfn: 0, formFeeAfn: 0, attachmentFeeAfn: 0,
    electronicSelection: "none", t1StartDate: "", t1EndDate: "",
    landBaseAfn: 0, landDailyRatePercent: 0, exemptDays: 0
  };
  assert.throws(() => calculateAssessmentFeeData({ ...base, vehicleCount: 0 }), /between 1 and 1000/);
  assert.throws(() => calculateAssessmentFeeData({ ...base, soilType: "unknown" }), /soilType/);
  assert.throws(() => calculateAssessmentFeeData({ ...base, electronicSelection: "auto" }), /electronic fee selection/);
  assert.throws(() => calculateAssessmentFeeData({ ...base, landBaseAfn: 1000 }), /Both T1 dates/);
  assert.throws(() => calculateAssessmentFeeData({ ...base, landDailyRatePercent: 0.005 }), /increments of 0.01/);
  assert.throws(() => calculateAssessmentFeeData({ ...base, t1StartDate: "1404/1/1", t1EndDate: "1404/2/1", exemptDays: 32 }), /cannot exceed/);
  const registrationOnly = calculateAssessmentFeeData({ ...base, t1StartDate: "1404/1/1" });
  assert.equal(registrationOnly.t1StartDate,"1404/1/1");
  assert.equal(registrationOnly.t1CalendarDays,null);
  assert.equal(registrationOnly.calculations.land,null);
  assert.throws(() => calculateAssessmentFeeData({ ...base, t1EndDate: "1404/2/30" }), /T1 registration date is required/);
  const datesOnly = calculateAssessmentFeeData({ ...base, t1StartDate: "1404/1/1", t1EndDate: "1404/2/30" });
  assert.equal(datesOnly.t1CalendarDays, 60);
  assert.equal(datesOnly.chargeableDays, 60);
  assert.equal(datesOnly.calculations.land, null);
  assert.equal(calculateAssessmentFeeData(base).calculations.totalAmountAfn, 0);
  assert.equal(calculateAssessmentFeeData(base).calculations.t1Service.totalAmountAfn, 0);
  assert.throws(() => calculateAssessmentFeeData({ ...base, t1Count: 1001 }), /t1Count/);
  assert.throws(() => calculateAssessmentFeeData({ ...base, t1ServiceFeeAfn: 1000 }), /t1Count is required/);
  assert.throws(() => calculateAssessmentFeeData({ ...base, t1ServiceFeeAfn: 1.5 }), /t1ServiceFeeAfn/);
});


test("HSC and TSC comparison is conditional and reports differences without inventing duty", () => {
  const base = {
    violationType: "hsc",
    processedTariffCode: "32081000", processedTc: "156", processedPercentage: 10, processedPrice: 1.5,
    reviewedTariffCode: "32081000", reviewedTc: "145", reviewedPercentage: 16, reviewedPrice: 1.8
  };
  const result = calculateHscTscComparison(base);
  assert.equal(result.applicable, true);
  assert.equal(result.differences.tariffCodeMatch, true);
  assert.equal(result.differences.tcMatch, false);
  assert.equal(result.differences.percentage, 6);
  assert.ok(Math.abs(result.differences.price - 0.3) < 1e-10);
  assert.equal(calculateHscTscComparison({ violationType: "other" }).applicable, false);
  assert.throws(() => calculateHscTscComparison({ ...base, reviewedPrice: "" }), /reviewedPrice/);
});

test("assessment fee bundle preserves HSC/TSC comparison in the saved calculation snapshot", () => {
  const result = calculateAssessmentFeeData({
    vehicleCount: 1, scaleFeeAfn: 0, wireSealFeeAfn: 0, soilType: "none", soilFeeAfn: 0,
    formFeeAfn: 0, attachmentFeeAfn: 0, electronicSelection: "none", t1StartDate: "", t1EndDate: "",
    landBaseAfn: 0, landDailyRatePercent: 0, exemptDays: 0,
    violationType: "tsc",
    processedTariffCode: "32081000", processedTc: "156", processedPercentage: 10, processedPrice: 1.5,
    reviewedTariffCode: "32081000", reviewedTc: "145", reviewedPercentage: 16, reviewedPrice: 1.8
  });
  assert.equal(result.violationType, "tsc");
  assert.equal(result.hscTscComparison.differences.percentage, 6);
  assert.equal(result.calculations.totalAmountAfn, 0);
});
