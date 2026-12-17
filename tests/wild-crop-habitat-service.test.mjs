import test from "node:test";
import assert from "node:assert/strict";
import {
  WILD_CROP_HABITATS,
  getWildCropHabitatRequirements,
  getWildCropsForClimate,
  isWildCropSuitableForClimate
} from "../packs/behavior_pack/scripts/core/wild-crop-habitat-service.mjs";

test("all 29 cultivated crop types have wild habitat temperature and rainfall ranges", () => {
  assert.equal(Object.keys(WILD_CROP_HABITATS).length, 29);
  for (const [cropId, range] of Object.entries(WILD_CROP_HABITATS)) {
    assert.ok(Number.isFinite(range.minTemperatureC), cropId + " minimum temperature");
    assert.ok(Number.isFinite(range.maxTemperatureC), cropId + " maximum temperature");
    assert.ok(range.minTemperatureC <= range.maxTemperatureC, cropId + " temperature order");
    assert.ok(Number.isFinite(range.minRainfallMm), cropId + " minimum rainfall");
    assert.ok(Number.isFinite(range.maxRainfallMm), cropId + " maximum rainfall");
    assert.ok(range.minRainfallMm <= range.maxRainfallMm, cropId + " rainfall order");
    assert.equal(Object.isFrozen(range), true, cropId + " habitat is immutable");
  }
});

test("wild crop climate bounds are inclusive at every edge", () => {
  const range = getWildCropHabitatRequirements("wheat");
  assert.equal(isWildCropSuitableForClimate("wheat", range.minTemperatureC, range.minRainfallMm), true);
  assert.equal(isWildCropSuitableForClimate("wheat", range.maxTemperatureC, range.maxRainfallMm), true);
  assert.equal(isWildCropSuitableForClimate("wheat", range.minTemperatureC - 0.01, range.minRainfallMm), false);
  assert.equal(isWildCropSuitableForClimate("wheat", range.maxTemperatureC + 0.01, range.maxRainfallMm), false);
  assert.equal(isWildCropSuitableForClimate("wheat", range.minTemperatureC, range.minRainfallMm - 0.01), false);
  assert.equal(isWildCropSuitableForClimate("wheat", range.maxTemperatureC, range.maxRainfallMm + 0.01), false);
});

test("wild crop climate lookup returns every crop suitable for the supplied regional climate", () => {
  const crops = getWildCropsForClimate(15, 350);
  assert.ok(crops.includes("cassava"));
  assert.ok(crops.includes("green_beans"));
  assert.ok(crops.includes("wheat"));
  assert.ok(crops.includes("rice"));
  assert.equal(crops.includes("sugarcane"), false);
  const warmClimateCrops = getWildCropsForClimate(20, 350);
  assert.ok(warmClimateCrops.includes("sugarcane"));
  assert.equal(warmClimateCrops.includes("canola"), false);
  assert.deepEqual(crops, getWildCropsForClimate(15, 350));
});

test("unknown crop ids and invalid climate samples never produce wild crop matches", () => {
  assert.equal(getWildCropHabitatRequirements("not_a_crop"), null);
  assert.equal(isWildCropSuitableForClimate("wheat", NaN, 200), false);
  assert.equal(isWildCropSuitableForClimate("wheat", 10, Infinity), false);
  assert.deepEqual(getWildCropsForClimate(NaN, 200), []);
  assert.deepEqual(getWildCropsForClimate(10, Infinity), []);
});

test("wild crop habitat rules are independent of farmland hydration", () => {
  assert.equal(isWildCropSuitableForClimate("rice", 20, 300), true);
});
