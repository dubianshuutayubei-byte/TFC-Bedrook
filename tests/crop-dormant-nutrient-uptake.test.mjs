import test from "node:test";
import assert from "node:assert/strict";
import { advanceCropNutrientCycle, createSoilState } from "../packs/behavior_pack/scripts/core/agriculture-service.mjs";

test("dormant or climate-blocked crops still absorb NPK while time passes", () => {
  const soil = createSoilState({ nitrogen: 60, phosphorus: 45, potassium: 30 });
  const profile = {
    nutrientDemand: { nitrogen: 100, phosphorus: 50, potassium: 40 },
    nutrientEffects: { nitrogen: 0.8, phosphorus: 0, potassium: 0 }
  };
  const result = advanceCropNutrientCycle(soil, profile, 96, 0, {});
  const expected = { nitrogen: 100 * 96 / 288, phosphorus: 50 * 96 / 288, potassium: 40 * 96 / 288 };
  for (const nutrient of ["nitrogen", "phosphorus", "potassium"]) {
    assert.ok(Math.abs(result.consumed[nutrient] - expected[nutrient]) < 1e-9);
    assert.ok(Math.abs(result.absorbed[nutrient] - expected[nutrient]) < 1e-9);
    assert.ok(Math.abs(result.soil[nutrient] - (soil[nutrient] - expected[nutrient])) < 1e-9);
  }
});

test("actively growing crops continue to absorb nutrients on the elapsed-time budget", () => {
  const soil = createSoilState({ nitrogen: 60, phosphorus: 45, potassium: 30 });
  const profile = { nutrientDemand: { nitrogen: 100, phosphorus: 50, potassium: 40 } };
  const result = advanceCropNutrientCycle(soil, profile, 24, 0.5, {});
  assert.deepEqual(result.consumed, { nitrogen: 8.333333333333334, phosphorus: 4.166666666666667, potassium: 3.3333333333333335 });
  assert.ok(result.soil.nitrogen < soil.nitrogen);
  assert.ok(result.soil.phosphorus < soil.phosphorus);
  assert.ok(result.soil.potassium < soil.potassium);
});
