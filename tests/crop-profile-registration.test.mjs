import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

const cropBlock = JSON.parse(readFileSync(new URL("../packs/behavior_pack/blocks/crop.json", import.meta.url), "utf8"));
const registeredTypes = cropBlock["minecraft:block"].description.states["tfc:crop_type"];

test("all crop profiles are represented in the Bedrock crop block state", () => {
  const names = Object.keys(CROP_PROFILES);
  assert.equal(names.length, 29);
  assert.deepEqual(names.filter(name => !registeredTypes.includes(name)), []);
});

test("every crop profile has a complete climate, hydration, seed and harvest definition", () => {
  for (const [name, profile] of Object.entries(CROP_PROFILES)) {
    assert.ok(Number.isFinite(profile.minTemperatureC), name + " minTemperatureC");
    assert.ok(Number.isFinite(profile.maxTemperatureC), name + " maxTemperatureC");
    assert.ok(profile.minTemperatureC <= profile.maxTemperatureC, name + " temperature range");
    assert.ok(Number.isFinite(profile.minHydration), name + " minHydration");
    assert.ok(Number.isFinite(profile.maxHydration), name + " maxHydration");
    assert.ok(profile.minHydration <= profile.maxHydration, name + " hydration range");
    assert.match(profile.seed, /^tfc:[a-z0-9_]+$/);
    assert.match(profile.harvest, /^tfc:[a-z0-9_]+$/);
  }
});

test("crop seed identifiers are unique", () => {
  const seeds = Object.values(CROP_PROFILES).map(profile => profile.seed);
  assert.equal(new Set(seeds).size, seeds.length);
});

test("special crop requirements are explicitly declared", () => {
  assert.equal(CROP_PROFILES.rice.requiresWater, true);
  assert.equal(CROP_PROFILES.green_beans.supportRequired, true);
  assert.equal(CROP_PROFILES.tomato.supportRequired, true);
  assert.equal(CROP_PROFILES.maize.twoBlock, true);
  assert.equal(CROP_PROFILES.sugarcane.twoBlock, true);
  assert.equal(CROP_PROFILES.jute.twoBlock, true);
  assert.equal(CROP_PROFILES.papyrus.twoBlock, true);
});
