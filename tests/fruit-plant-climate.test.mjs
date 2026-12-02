import test from "node:test";
import assert from "node:assert/strict";
import { FRUIT_PLANT_CLIMATE_PROFILES, evaluateFruitPlantClimate } from "../packs/behavior_pack/scripts/core/fruit-plant-climate-profiles.mjs";

test("official TFC 1.21.x climate ranges exist for all twenty fruit plants", () => {
  assert.equal(Object.keys(FRUIT_PLANT_CLIMATE_PROFILES).length, 20);
  for (const profile of Object.values(FRUIT_PLANT_CLIMATE_PROFILES)) {
    assert.ok(Number.isFinite(profile.minTemperatureC));
    assert.ok(Number.isFinite(profile.maxTemperatureC));
    assert.ok(profile.minTemperatureC <= profile.maxTemperatureC);
    assert.ok(Number.isFinite(profile.minHydration));
    if (profile.maxHydration !== undefined) assert.ok(profile.minHydration <= profile.maxHydration);
  }
});

test("fruit climate evaluation rejects cold, hot, dry, and excessively wet conditions", () => {
  assert.equal(evaluateFruitPlantClimate("banana", { temperatureC: 5, hydration: 40 }).suitable, false);
  assert.equal(evaluateFruitPlantClimate("banana", { temperatureC: 20, hydration: 10 }).suitable, false);
  assert.equal(evaluateFruitPlantClimate("blueberry", { temperatureC: 0, hydration: 95 }).suitable, false);
  assert.equal(evaluateFruitPlantClimate("blueberry", { temperatureC: 0, hydration: 50 }).suitable, true);
});

test("missing climate data never defaults to suitable", () => {
  assert.equal(evaluateFruitPlantClimate("unknown", { temperatureC: 10, hydration: 50 }).suitable, false);
  assert.equal(evaluateFruitPlantClimate("cherry", { temperatureC: NaN, hydration: 50 }).suitable, false);
});
