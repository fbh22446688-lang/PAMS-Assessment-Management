"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { calculatePercentageFee, calculatePerUnitFee } = require("../domain/fee-calculator");

test("percentage fee uses explicit base and exact integer arithmetic", () => {
  assert.equal(calculatePercentageFee({basePul:158427400,rateBasisPoints:1000,roundingMode:"exact"}).amountPul,15842740);
  assert.equal(calculatePercentageFee({basePul:10001,rateBasisPoints:50,roundingMode:"half_up"}).amountPul,50);
});

test("percentage rounding mode is explicit and enforced", () => {
  assert.equal(calculatePercentageFee({basePul:10001,rateBasisPoints:50,roundingMode:"down"}).amountPul,50);
  assert.equal(calculatePercentageFee({basePul:10001,rateBasisPoints:50,roundingMode:"up"}).amountPul,51);
  assert.throws(()=>calculatePercentageFee({basePul:10001,rateBasisPoints:50,roundingMode:"exact"}),/not exact/);
});

test("fixed per-unit fees support fractional quantities without floats", () => {
  assert.equal(calculatePerUnitFee({unitAmountPul:25000,quantityScaled:8,quantityScale:1}).amountPul,200000);
  assert.equal(calculatePerUnitFee({unitAmountPul:25000,quantityScaled:15,quantityScale:10,roundingMode:"exact"}).amountPul,37500);
});

test("rejects invalid values and unsupported rounding rules", () => {
  assert.throws(()=>calculatePercentageFee({basePul:-1,rateBasisPoints:100}),/non-negative/);
  assert.throws(()=>calculatePerUnitFee({unitAmountPul:10,quantityScaled:1,quantityScale:0}),/greater than zero/);
  assert.throws(()=>calculatePercentageFee({basePul:10,rateBasisPoints:1,roundingMode:"random"}),/Unsupported/);
});
