import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");

test("farmland initializes soil fertility and rainfall from its biome", () => {
  assert.match(runtime, /fertilityClass:saved\.fertilityClass\?\?inferSoilFertilityClassFromBiomeId\(biomeId\)/);
  assert.match(runtime, /rainfallMultiplier:saved\.rainfallMultiplier\?\?inferBiomeRainfallMultiplierFromBiomeId\(biomeId\)/);
});

test("saved soil fertility and rainfall values take precedence over biome defaults", () => {
  assert.match(runtime, /fertilityClass:saved\.fertilityClass\?\?inferSoilFertilityClassFromBiomeId/);
  assert.match(runtime, /rainfallMultiplier:saved\.rainfallMultiplier\?\?inferBiomeRainfallMultiplierFromBiomeId/);
});

test("soil inference reads biome at the farmland block position with a safe plains fallback", () => {
  assert.match(runtime, /biomeId="minecraft:plains"/);
  assert.match(runtime, /block\.dimension\.getBiome\(\{x:Math\.floor\(block\.location\.x\),y:Math\.floor\(block\.location\.y\),z:Math\.floor\(block\.location\.z\)\}\)\.id/);
});
