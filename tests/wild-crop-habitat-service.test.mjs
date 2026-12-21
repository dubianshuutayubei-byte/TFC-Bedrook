import test from "node:test";
import assert from "node:assert/strict";
import {
  WILD_CROP_HABITATS,
  createWildCropPatchSpeciesLock,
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


test("all 29 wild-crop habitat bounds match the official TFC 1.21 Field Guide table", () => {
  const expected = {
    cassava: [10.4, 40, 260, 500],
    green_beans: [-4, 19.4, 150, 410],
    lentils: [-7.6, 19.4, 75, 190],
    peanuts: [12.2, 40, 130, 360],
    soybean: [-9.4, 15.8, 160, 410],
    barley: [-9.4, 17.6, 70, 310],
    oat: [-9.4, 15.8, 140, 400],
    rye: [-9.4, 8.6, 100, 350],
    maize: [-9.4, 23, 300, 500],
    wheat: [-9.4, 15.8, 100, 400],
    rice: [8.6, 40, 200, 500],
    beet: [-13, 23, 70, 300],
    cabbage: [-13, 23, 60, 280],
    carrot: [-13, 23, 100, 400],
    garlic: [-5.8, 15.8, 60, 310],
    onion: [-7.6, 21.2, 100, 390],
    potato: [-9.4, 15.8, 200, 420],
    squash: [-9.4, 19.4, 90, 390],
    tomato: [1.4, 40, 120, 390],
    red_bell_pepper: [12.2, 40, 190, 450],
    yellow_bell_pepper: [12.2, 40, 190, 450],
    pumpkin: [-9.4, 23, 120, 390],
    melon: [5, 40, 200, 500],
    canola: [-13, 3.2, 120, 320],
    radish: [-11.2, 6.8, 190, 410],
    alfalfa: [-14.8, 5, 240, 480],
    jute: [1.4, 19.4, 100, 410],
    papyrus: [12.2, 40, 310, 500],
    sugarcane: [17.6, 40, 160, 500]
  };
  assert.deepEqual(Object.keys(WILD_CROP_HABITATS).sort(), Object.keys(expected).sort());
  for (const [cropId, [minTemperatureC, maxTemperatureC, minRainfallMm, maxRainfallMm]] of Object.entries(expected)) {
    assert.deepEqual(WILD_CROP_HABITATS[cropId], {
      minTemperatureC, maxTemperatureC, minRainfallMm, maxRainfallMm
    }, cropId + " must match the Field Guide table");
  }
});


test("a wild-crop patch locks to one species across candidates with different climates", () => {
  const patch = createWildCropPatchSpeciesLock();
  assert.equal(patch.select("wheat", 10, 250), true);
  assert.equal(patch.cropId, "wheat");
  assert.equal(patch.isSuitable(10, 250), true);
  assert.equal(patch.isSuitable(20, 250), false);
  assert.equal(patch.select("tomato", 20, 250), false);
  assert.equal(patch.cropId, "wheat");
});

test("a partially generated patch resumes using the species already present", () => {
  const patch = createWildCropPatchSpeciesLock();
  assert.equal(patch.adoptExisting("barley"), true);
  assert.equal(patch.cropId, "barley");
  assert.equal(patch.select("wheat", 5, 200), false);
  assert.equal(patch.isSuitable(5, 200), true);
});

test("invalid existing species and unsuitable candidates do not lock a patch", () => {
  const patch = createWildCropPatchSpeciesLock();
  assert.equal(patch.adoptExisting("not_a_crop"), false);
  assert.equal(patch.select("sugarcane", 10, 200), false);
  assert.equal(patch.cropId, null);
  assert.equal(patch.select("wheat", 10, 200), true);
});
