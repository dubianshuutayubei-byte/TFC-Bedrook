import test from "node:test";
import assert from "node:assert/strict";
import { calculateCropNutrientSimulation, createSoilState } from "../packs/behavior_pack/scripts/core/agriculture-service.mjs";

const profile = {
  nutrientDemand: { nitrogen: 100, phosphorus: 60, potassium: 40 },
  nutrientEffects: { nitrogen: 0.8, phosphorus: 0.2, potassium: 0 }
};

test("one crop interval commits NPK uptake once while yield uses only active growth", () => {
  const soil = createSoilState({ nitrogen: 80, phosphorus: 70, potassium: 50 });
  const result = calculateCropNutrientSimulation({
    soilInput: soil,
    profile,
    seasonalHours: 96,
    activeGrowthHours: 24,
    growthDelta: 0.125,
    absorbed: {},
    nutrientsForGrowth: 200
  });

  assert.deepEqual(result.soil, result.soilCycle.soil);
  assert.deepEqual(result.absorbed, result.soilCycle.absorbed);
  assert.equal(result.soilCycle.consumed.nitrogen, 100 * 96 / 288);
  assert.equal(result.yieldCycle.consumed.nitrogen, 100 * 24 / 288);
  assert.ok(Math.abs(result.soil.nitrogen - (80 - 100 * 96 / 288 + 0.8 * 0.125 * 0.3)) < 1e-9);
  assert.ok(result.totalGrowthDelta > result.activeGrowthTotalDelta);
});

test("seasonal dormancy pauses uptake and soil restoration", () => {
  const soil = createSoilState({ nitrogen: 80, phosphorus: 70, potassium: 50 });
  const result = calculateCropNutrientSimulation({
    soilInput: soil, profile, seasonalHours: 0, activeGrowthHours: 0,
    growthDelta: 0, absorbed: {}, nutrientsForGrowth: 200
  });
  assert.deepEqual(result.soil, soil);
  assert.deepEqual(result.absorbed, { nitrogen: 0, phosphorus: 0, potassium: 0 });
  assert.equal(result.totalGrowthDelta, 0);
  assert.equal(result.activeGrowthTotalDelta, 0);
});

test("climate-blocked growth still consumes seasonal nutrients but cannot generate positive soil effects", () => {
  const soil = createSoilState({ nitrogen: 80, phosphorus: 70, potassium: 50 });
  const result = calculateCropNutrientSimulation({
    soilInput: soil, profile, seasonalHours: 48, activeGrowthHours: 0,
    growthDelta: 0, absorbed: {}, nutrientsForGrowth: 200
  });
  assert.equal(result.soilCycle.consumed.nitrogen, 100 * 48 / 288);
  assert.deepEqual(result.yieldCycle.consumed, { nitrogen: 0, phosphorus: 0, potassium: 0 });
  assert.equal(result.soil.nitrogen, 80 - 100 * 48 / 288);
  assert.equal(result.soil.phosphorus, 70 - 60 * 48 / 288);
});
