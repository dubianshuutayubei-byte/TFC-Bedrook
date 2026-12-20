import test from "node:test";
import assert from "node:assert/strict";
import { FRUIT_PLANT_CLIMATE_PROFILES } from "../packs/behavior_pack/scripts/core/fruit-plant-climate-profiles.mjs";

const worldgenTemperatureRanges = {
  blackberry: [-5.2, 19.4],
  raspberry: [-10.6, 14.0],
  blueberry: [-8.8, 8.6],
  elderberry: [-5.2, 15.8],
  cherry: [-5.2, 14.0],
  green_apple: [-10.6, 10.4],
  lemon: [7.4, 24.8],
  olive: [2.0, 23.0],
  orange: [9.2, 40.0],
  peach: [-3.4, 15.8],
  plum: [-7.0, 12.2],
  red_apple: [-10.6, 10.4],
};

test("every temperature-gated fruit has separate worldgen and plant-survival climate data", () => {
  for (const [species, [worldgenMin, worldgenMax]] of Object.entries(worldgenTemperatureRanges)) {
    const survival = FRUIT_PLANT_CLIMATE_PROFILES[species];
    assert.ok(survival, species + " survival profile exists");
    assert.ok(Number.isFinite(survival.minTemperatureC), species + " survival minimum");
    assert.ok(Number.isFinite(survival.maxTemperatureC), species + " survival maximum");
    assert.ok(worldgenMin <= worldgenMax, species + " worldgen interval valid");
    assert.ok(survival.minTemperatureC <= survival.maxTemperatureC, species + " survival interval valid");
  }
});

test("worldgen placement ranges are not silently replaced by plant survival ranges", () => {
  const examples = ["blackberry", "blueberry", "lemon", "olive", "peach"];
  for (const species of examples) {
    const [worldgenMin, worldgenMax] = worldgenTemperatureRanges[species];
    const survival = FRUIT_PLANT_CLIMATE_PROFILES[species];
    assert.notDeepEqual(
      [worldgenMin, worldgenMax],
      [survival.minTemperatureC, survival.maxTemperatureC],
      species + " uses distinct TFC placement and growth intervals"
    );
  }
});

test("growth hydration limits remain separate from regional worldgen filters", () => {
  for (const profile of Object.values(FRUIT_PLANT_CLIMATE_PROFILES)) {
    assert.ok(Number.isFinite(profile.minHydration));
    assert.ok(profile.minHydration >= 0 && profile.minHydration <= 100);
  }
});
