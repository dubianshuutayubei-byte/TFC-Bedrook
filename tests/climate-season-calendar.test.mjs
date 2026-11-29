import test from "node:test";
import assert from "node:assert/strict";
import { getSeasonName, getTfcCalendarDate, calculateTemperatureC } from "../packs/behavior_pack/scripts/core/climate-service.mjs";

test("TFC calendar uses twelve eight-day months in a 96-day year", () => {
  assert.deepEqual(getTfcCalendarDate(0), { dayOfYear: 0, monthIndex: 0, monthName: "1月", dayOfMonth: 1, season: "冬" });
  assert.deepEqual(getTfcCalendarDate(8), { dayOfYear: 8, monthIndex: 1, monthName: "2月", dayOfMonth: 1, season: "冬" });
  assert.deepEqual(getTfcCalendarDate(16), { dayOfYear: 16, monthIndex: 2, monthName: "3月", dayOfMonth: 1, season: "春" });
  assert.deepEqual(getTfcCalendarDate(40), { dayOfYear: 40, monthIndex: 5, monthName: "6月", dayOfMonth: 1, season: "夏" });
  assert.deepEqual(getTfcCalendarDate(64), { dayOfYear: 64, monthIndex: 8, monthName: "9月", dayOfMonth: 1, season: "秋" });
  assert.deepEqual(getTfcCalendarDate(88), { dayOfYear: 88, monthIndex: 11, monthName: "12月", dayOfMonth: 1, season: "冬" });
});

test("season boundaries match TFC spring, summer, fall and winter month groups", () => {
  assert.equal(getSeasonName(15), "冬");
  assert.equal(getSeasonName(16), "春");
  assert.equal(getSeasonName(39), "春");
  assert.equal(getSeasonName(40), "夏");
  assert.equal(getSeasonName(63), "夏");
  assert.equal(getSeasonName(64), "秋");
  assert.equal(getSeasonName(87), "秋");
  assert.equal(getSeasonName(88), "冬");
  assert.equal(getSeasonName(95), "冬");
  assert.equal(getSeasonName(96), "冬");
  assert.equal(getSeasonName(-1), "冬");
});

test("seasonal temperature curve matches TFC monthly temperature modifiers", () => {
  const expected = [-1, -0.866, -0.5, 0, 0.5, 0.866, 1, 0.866, 0.5, 0, -0.5, -0.866];
  for (let month = 0; month < 12; month++) {
    const temperature = calculateTemperatureC({ meanAnnualTempC: 0, seasonalAmplitudeC: 1, dayOfYear: month * 8 });
    assert.ok(Math.abs(temperature - expected[month]) < 0.002, "month " + (month + 1));
  }
});
