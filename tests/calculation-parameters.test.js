"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { validateCalculationParameter, validateParameterChange } = require("../domain/calculation-parameters");

test("only approved input parameters are editable", () => {
  assert.equal(validateCalculationParameter("dutyRateBps", 1000).valid, true);
  assert.equal(validateCalculationParameter("exchangeRateMicrosAfnPerUsd", 70980000).valid, true);
  assert.equal(validateCalculationParameter("formulaExpression", "x*y").code, "PARAMETER_NOT_EDITABLE");
});
test("weight and per kg/liter/unit rates accept bounded integer precision", () => {
  for (const key of ["usdRateMicrosPerKg","usdRateMicrosPerLiter","usdRateMicrosPerUnit","weightGramsPerUnit"]) {
    assert.equal(validateCalculationParameter(key, 1250000).valid, true);
    assert.equal(validateCalculationParameter(key, -1).valid, false);
  }
});
test("parameter changes require admin identity and a reason", () => {
  const change = { key:"dutyRateBps", value:1250, actorId:"admin-1", actorRole:"admin", reason:"تعرفه مصوب جدید" };
  assert.equal(validateParameterChange(change).valid, true);
  assert.equal(validateParameterChange({...change, actorRole:"user"}).code, "ADMIN_ONLY");
  assert.equal(validateParameterChange({...change, reason:" "}).code, "CHANGE_REASON_REQUIRED");
});
test("calculation parameters reject unsafe precision and out-of-range rates", () => {
  assert.equal(validateCalculationParameter("dutyRateBps", 1000001).valid, false);
  assert.equal(validateCalculationParameter("dutyRateBps", 1.5).valid, false);
});
