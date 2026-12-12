const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const appSource = fs.readFileSync(require.resolve("../app.js"), "utf8");
const start = appSource.indexOf("const PAMS_PERSIAN_DATE_FORMATTER=");
const end = appSource.indexOf("function pamsDateInputValue", start);
assert.ok(start >= 0 && end > start, "calendar conversion functions must remain available");

const calendarSource = appSource.slice(start, end) + "\nthis.calendar = { pamsDateParts, pamsJalaliToGregorian, pamsToAsciiDigits };";
const context = { Intl, Date, Number, String, localStorage: { getItem: () => null } };
vm.createContext(context);
vm.runInContext(calendarSource, context);
const { pamsDateParts, pamsJalaliToGregorian, pamsToAsciiDigits } = context.calendar;

function iso(date) {
  return date ? date.toISOString().slice(0, 10) : null;
}

test("Jalali Nowruz dates convert correctly around Gregorian leap years", () => {
  assert.equal(iso(pamsJalaliToGregorian(1402, 1, 1)), "2023-03-21");
  assert.equal(iso(pamsJalaliToGregorian(1403, 1, 1)), "2024-03-20");
  assert.equal(iso(pamsJalaliToGregorian(1404, 1, 1)), "2025-03-21");
  assert.equal(iso(pamsJalaliToGregorian(1405, 1, 1)), "2026-03-21");
});

test("Esfand 30 is accepted only when it exists in the Persian calendar year", () => {
  assert.equal(iso(pamsJalaliToGregorian(1403, 12, 30)), "2025-03-20");
  assert.equal(pamsJalaliToGregorian(1404, 12, 30), null);
  assert.equal(pamsJalaliToGregorian(1405, 12, 30), null);
});

test("month lengths and invalid dates are checked", () => {
  assert.equal(iso(pamsJalaliToGregorian(1403, 1, 31)), "2024-04-19");
  assert.equal(iso(pamsJalaliToGregorian(1403, 6, 31)), "2024-09-21");
  assert.equal(pamsJalaliToGregorian(1403, 7, 31), null);
  assert.equal(pamsJalaliToGregorian(1403, 12, 31), null);
  assert.equal(pamsJalaliToGregorian(1403, 0, 1), null);
});

test("converted Gregorian dates round-trip to the same Jalali date", () => {
  for (const [year, month, day] of [[1402,1,1],[1403,1,1],[1403,12,30],[1404,1,1],[1405,12,29]]) {
    const gregorian = pamsJalaliToGregorian(year, month, day);
    assert.ok(gregorian);
    assert.deepEqual(JSON.parse(JSON.stringify(pamsDateParts(gregorian))), { year, month, day });
  }
});

test("Persian, Arabic and ASCII digits normalize consistently", () => {
  assert.equal(pamsToAsciiDigits("۱۴۰۳/۱۲/۳۰"), "1403/12/30");
  assert.equal(pamsToAsciiDigits("١٤٠٣/١٢/٣٠"), "1403/12/30");
  assert.equal(pamsToAsciiDigits("1403/12/30"), "1403/12/30");
});
