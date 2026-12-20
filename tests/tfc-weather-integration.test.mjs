import test from "node:test";
import assert from "node:assert/strict";
import {
  createWeatherHistoryLedger,
  seedWeatherStream,
  recordWeatherTransition,
} from "../packs/behavior_pack/scripts/core/weather-history-service.mjs";
import { integrateTfcWeatherRainfall } from "../packs/behavior_pack/scripts/core/tfc-weather-integration.mjs";
import { calculateTfcAverageSeasonalRainfallFactor } from "../packs/behavior_pack/scripts/core/climate-service.mjs";

test("TFC weather integration preserves annual-average rainfall when variance is zero", () => {
  let ledger = seedWeatherStream(createWeatherHistoryLedger(), "overworld", 0, "rain");
  ledger = recordWeatherTransition(ledger, "overworld", 24000 * 96, "clear");
  const result = integrateTfcWeatherRainfall(ledger, "overworld", 0, 24000 * 96, {
    rainVariance: 0,
    isNorthernHemisphere: true,
  });
  assert.ok(Math.abs(result.rainfallMm - 0.8 * 24 * 96) < 1e-9);
  assert.equal(result.coveredTicks, 24000 * 96);
});

test("TFC weather integration applies hemisphere-aware seasonal averages per weather segment", () => {
  const start = 40 * 24000;
  const split = 52 * 24000;
  const end = 64 * 24000;
  let ledger = seedWeatherStream(createWeatherHistoryLedger(), "overworld", start, "rain");
  ledger = recordWeatherTransition(ledger, "overworld", split, "clear");
  const northFactor = calculateTfcAverageSeasonalRainfallFactor(0.8, 40, 12, true);
  const expected = 0.8 * 24 * 12 * northFactor;
  const result = integrateTfcWeatherRainfall(ledger, "overworld", start, end, {
    rainVariance: 0.8,
    isNorthernHemisphere: true,
  });
  assert.ok(Math.abs(result.rainfallMm - expected) < 1e-9);
  assert.equal(result.coveredTicks, 24 * 24000);
});

test("unknown weather coverage remains explicitly excluded from TFC rainfall", () => {
  const ledger = seedWeatherStream(createWeatherHistoryLedger(), "overworld", 10000, "rain");
  const result = integrateTfcWeatherRainfall(ledger, "overworld", 0, 20000);
  assert.equal(result.rainfallMm, 0.8 * 10);
  assert.equal(result.uncoveredTicks, 10000);
});

test("TFC weather integration rejects invalid rainfall variance", () => {
  const ledger = seedWeatherStream(createWeatherHistoryLedger(), "overworld", 0, "clear");
  assert.throws(() => integrateTfcWeatherRainfall(ledger, "overworld", 0, 1000, {
    rainVariance: Number.NaN,
  }), TypeError);
});
