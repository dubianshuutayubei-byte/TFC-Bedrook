import test from "node:test";
import assert from "node:assert/strict";
import { FRUIT_PLANT_CLIMATE_PROFILES, evaluateFruitPlantClimate } from "../packs/behavior_pack/scripts/core/fruit-plant-climate-profiles.mjs";
import { getBiomeClimateProfile, adjustTfcAverageTemperatureForElevation } from "../packs/behavior_pack/scripts/core/climate-service.mjs";
import { getBiomeAverageRainfallMm } from "../packs/behavior_pack/scripts/core/environment-service.mjs";

const BIOMES = Object.freeze({
  "tfc:collisional_mountains": { temperatureC: 4, rainfallMm: 250, suitableCount: 16 },
  "tfc:old_mountains": { temperatureC: 4, rainfallMm: 300, suitableCount: 16 },
  "tfc:rolling_hills": { temperatureC: 10, rainfallMm: 300, suitableCount: 14 },
  "tfc:highlands": { temperatureC: 12, rainfallMm: 250, suitableCount: 11 },
  "tfc:plateau": { temperatureC: 20, rainfallMm: 175, suitableCount: 1 },
  "tfc:mountains": { temperatureC: 4, rainfallMm: 250, suitableCount: 16 },
  "tfc:glaciated_mountains": { temperatureC: -2, rainfallMm: 225, suitableCount: 14 },
  "tfc:river": { temperatureC: 12, rainfallMm: 275, suitableCount: 12 }
});

test("20 fruit plants are evaluated against all eight custom TFC biome climate fallbacks", () => {
  assert.equal(Object.keys(FRUIT_PLANT_CLIMATE_PROFILES).length, 20);
  assert.equal(Object.keys(BIOMES).length, 8);
  for (const [biomeId, expected] of Object.entries(BIOMES)) {
    const profile = getBiomeClimateProfile(biomeId);
    const temperatureC = adjustTfcAverageTemperatureForElevation(63, profile.meanAnnualTempC);
    const rainfallMm = getBiomeAverageRainfallMm(biomeId);
    assert.equal(temperatureC, expected.temperatureC, biomeId + " temperature");
    assert.equal(rainfallMm, expected.rainfallMm, biomeId + " rainfall");
    const hydration = Math.max(0, Math.min(60, Math.round(rainfallMm / 10)));
    const suitable = Object.keys(FRUIT_PLANT_CLIMATE_PROFILES).filter(plantId =>
      evaluateFruitPlantClimate(plantId, { temperatureC, hydration }).suitable
    );
    assert.equal(suitable.length, expected.suitableCount, biomeId + " climate suitability count");
  }
});
