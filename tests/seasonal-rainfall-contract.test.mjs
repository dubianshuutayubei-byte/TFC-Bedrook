import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateTfcSeasonalRainfallFactor,
  calculateTfcAverageSeasonalRainfallFactor,
} from "../packs/behavior_pack/scripts/core/climate-service.mjs";

test("seasonal rainfall stays within the official 0..2 annual-average envelope", () => {
  for (const hemisphere of [true, false]) {
    for (const variance of [-1, -0.5, 0, 0.5, 1]) {
      for (let day = 0; day <= 96; day += 1) {
        const factor = calculateTfcSeasonalRainfallFactor(variance, day / 96, hemisphere);
        assert.ok(factor >= 0 && factor <= 2, { hemisphere, variance, day, factor });
      }
    }
  }
});

test("zero rainfall variance is season-neutral in either hemisphere", () => {
  for (let day = 0; day <= 96; day += 3) {
    assert.equal(calculateTfcSeasonalRainfallFactor(0, day / 96, true), 1);
    assert.equal(calculateTfcSeasonalRainfallFactor(0, day / 96, false), 1);
  }
});

test("a complete 96-day year averages to annual rainfall in both hemispheres", () => {
  for (const hemisphere of [true, false]) {
    for (const variance of [-1, -0.75, -0.25, 0, 0.25, 0.75, 1]) {
      for (const startDay of [0, 13, 47, 95]) {
        const factor = calculateTfcAverageSeasonalRainfallFactor(variance, startDay, 96, hemisphere);
        assert.ok(Math.abs(factor - 1) < 1e-10, { hemisphere, variance, startDay, factor });
      }
    }
  }
});

test("southern hemisphere rainfall phase is the northern phase shifted by half a year", () => {
  for (const variance of [-1, -0.5, 0.5, 1]) {
    for (let day = 0; day < 96; day += 1) {
      const north = calculateTfcSeasonalRainfallFactor(variance, day / 96, true);
      const south = calculateTfcSeasonalRainfallFactor(variance, ((day + 48) % 96) / 96, false);
      assert.ok(Math.abs(north - south) < 1e-10, { variance, day, north, south });
    }
  }
});
