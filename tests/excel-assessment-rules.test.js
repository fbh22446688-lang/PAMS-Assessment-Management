"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  roundPulToNearestAfn,
  calculatePerVehicleFee,
  calculateSelectableElectronicFee,
  calculateCalendarDayDifference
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

test("calendar date difference counts elapsed days and validates dates", () => {
  assert.equal(calculateCalendarDayDifference({
    startDate: "2025-03-21", endDate: "2025-05-20"
  }), 60);
  assert.equal(calculateCalendarDayDifference({
    startDate: "2024-02-28", endDate: "2024-03-01"
  }), 2);
  assert.throws(() => calculateCalendarDayDifference({
    startDate: "2025-02-30", endDate: "2025-03-01"
  }), /valid calendar date/);
  assert.throws(() => calculateCalendarDayDifference({
    startDate: "2025-03-22", endDate: "2025-03-21"
  }), /on or after/);
});
