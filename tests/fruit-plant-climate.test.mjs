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

test("fruit climate catalogue covers exactly the seasonal fruit plant catalogue", async () => {
  const { FRUIT_PLANT_PROFILES } = await import("../packs/behavior_pack/scripts/core/fruit-plant-profiles.mjs");
  assert.deepEqual(
    Object.keys(FRUIT_PLANT_CLIMATE_PROFILES).sort(),
    Object.keys(FRUIT_PLANT_PROFILES).sort()
  );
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

test("every fruit plant accepts inclusive official climate boundaries", () => {
  for (const [plantId, profile] of Object.entries(FRUIT_PLANT_CLIMATE_PROFILES)) {
    const atMinimum = evaluateFruitPlantClimate(plantId, {
      temperatureC: profile.minTemperatureC,
      hydration: profile.minHydration
    });
    assert.equal(atMinimum.suitable, true, plantId + " minimum boundary");
    const atMaximumTemperature = evaluateFruitPlantClimate(plantId, {
      temperatureC: profile.maxTemperatureC,
      hydration: profile.minHydration
    });
    assert.equal(atMaximumTemperature.suitable, true, plantId + " maximum temperature boundary");
    if (profile.maxHydration !== undefined) {
      assert.equal(evaluateFruitPlantClimate(plantId, {
        temperatureC: profile.minTemperatureC,
        hydration: profile.maxHydration
      }).suitable, true, plantId + " maximum hydration boundary");
    }
  }
});

test("fruit plant climate rejects hydration outside the physical 0..100 scale", () => {
  for (const plantId of Object.keys(FRUIT_PLANT_CLIMATE_PROFILES)) {
    assert.deepEqual(
      evaluateFruitPlantClimate(plantId, { temperatureC: 10, hydration: -0.01 }),
      { suitable: false, reasons: ["invalid_hydration"] },
      plantId + " negative hydration"
    );
    assert.deepEqual(
      evaluateFruitPlantClimate(plantId, { temperatureC: 10, hydration: 100.01 }),
      { suitable: false, reasons: ["invalid_hydration"] },
      plantId + " hydration above 100"
    );
  }
});


test("fruit climate profiles and nested species records are immutable", () => {
  assert.equal(Object.isFrozen(FRUIT_PLANT_CLIMATE_PROFILES), true);
  for (const profile of Object.values(FRUIT_PLANT_CLIMATE_PROFILES)) {
    assert.equal(Object.isFrozen(profile), true);
  }
  assert.throws(() => { FRUIT_PLANT_CLIMATE_PROFILES.cherry.minTemperatureC = -100; }, TypeError);
});
