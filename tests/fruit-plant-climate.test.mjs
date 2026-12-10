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

test("all twenty fruit plant climate ranges match the TFC 1.21.x generated data",()=>{
 const expected={
  banana:[9.8,41.2,25,null],cranberry:[-15.4,9.8,25,null],
  blackberry:[-6.4,20.6,17,null],raspberry:[-11.8,15.2,15,95],
  blueberry:[-10,9.8,12,90],elderberry:[-6.4,17,9,85],
  snowberry:[-11.8,6.2,17,null],bunchberry:[-15.4,2.6,25,null],
  gooseberry:[-8.2,13.4,17,null],cloudberry:[-15.4,8,5,80],
  strawberry:[-2.8,18.8,11,90],wintergreen_berry:[-10,8,7,85],
  cherry:[-6.4,15.2,7,80],green_apple:[-11.8,11.6,10,75],
  lemon:[6.2,26,19,95],olive:[0.8,24.2,22,95],
  orange:[8,41.2,27,null],peach:[-4.6,17,15,95],
  plum:[-8.2,13.4,9,75],red_apple:[-11.8,11.6,16,75]
 };
 assert.deepEqual(Object.keys(FRUIT_PLANT_CLIMATE_PROFILES).sort(),Object.keys(expected).sort());
 for(const [id,[minT,maxT,minH,maxH]] of Object.entries(expected)){
  const profile=FRUIT_PLANT_CLIMATE_PROFILES[id];
  assert.deepEqual([profile.minTemperatureC,profile.maxTemperatureC,profile.minHydration,profile.maxHydration??null],[minT,maxT,minH,maxH],id);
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
