import test from "node:test";
import assert from "node:assert/strict";
import { FRUIT_PLANT_CLIMATE_PROFILES, evaluateFruitPlantClimate } from "../packs/behavior_pack/scripts/core/fruit-plant-climate-profiles.mjs";
import { calculateTfcTemperatureAtPosition, getBiomeClimateProfile } from "../packs/behavior_pack/scripts/core/climate-service.mjs";
import { getBiomeAverageRainfallMm } from "../packs/behavior_pack/scripts/core/environment-service.mjs";

const BIOMES = Object.freeze([
  "tfc:collisional_mountains", "tfc:old_mountains", "tfc:rolling_hills",
  "tfc:highlands", "tfc:plateau", "tfc:mountains",
  "tfc:glaciated_mountains", "tfc:river",
]);
const DAYS = Object.freeze(Array.from({ length: 12 }, (_, month) => month * 8 + 4));
const LATITUDE_SAMPLES = Object.freeze([0, 5000, 10000, 15000]);
const ELEVATIONS = Object.freeze([63, 100, 150]);

test("seasonal fruit climate audit samples every plant across all custom biomes, months, latitudes and elevations", () => {
  let samples = 0;
  const summary = Object.fromEntries(Object.keys(FRUIT_PLANT_CLIMATE_PROFILES).map(id => [id, { suitable: 0, unsuitable: 0 }]));

  for (const biomeId of BIOMES) {
    const regional = getBiomeClimateProfile(biomeId);
    const hydration = Math.max(0, Math.min(60, Math.round(getBiomeAverageRainfallMm(biomeId) / 10)));
    for (const dayOfYear of DAYS) {
      for (const z of LATITUDE_SAMPLES) {
        for (const y of ELEVATIONS) {
          const temperatureC = calculateTfcTemperatureAtPosition({
            averageSeaLevelTemperatureC: regional.meanAnnualTempC,
            y, z, dayOfYear, fractionOfDay: 0.5, randomA: 0.5, randomB: 0.5,
          });
          assert.ok(Number.isFinite(temperatureC), biomeId + " day=" + dayOfYear + " z=" + z + " y=" + y);
          for (const plantId of Object.keys(FRUIT_PLANT_CLIMATE_PROFILES)) {
            const result = evaluateFruitPlantClimate(plantId, { temperatureC, hydration });
            assert.equal(typeof result.suitable, "boolean", plantId);
            summary[plantId][result.suitable ? "suitable" : "unsuitable"]++;
            samples++;
          }
        }
      }
    }
  }

  assert.equal(samples, 20 * 8 * 12 * 4 * 3);
  assert.equal(Object.keys(summary).length, 20);
  for (const [plantId, counts] of Object.entries(summary)) {
    assert.ok(counts.suitable + counts.unsuitable > 0, plantId + " must be sampled");
  }
});
