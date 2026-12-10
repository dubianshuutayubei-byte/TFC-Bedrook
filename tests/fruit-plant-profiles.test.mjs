import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FRUIT_PLANT_PROFILES, getFruitPlantLifecycle, isFruitPlantHarvestable, validateFruitPlantProfiles } from "../packs/behavior_pack/scripts/core/fruit-plant-profiles.mjs";

const source = JSON.parse(readFileSync(new URL("../packs/behavior_pack/data/fruit-plants.json", import.meta.url), "utf8"));

test("fruit plant runtime profiles mirror the canonical data catalog", () => {
  assert.deepEqual(FRUIT_PLANT_PROFILES, source);
  assert.equal(Object.keys(source).length, 20);
  assert.deepEqual(validateFruitPlantProfiles(source), []);
});

test("TFC 1.21.x berry and fruit-tree families are represented", () => {
  const profiles = Object.values(source);
  const count = kind => profiles.filter(profile => profile.kind === kind).length;
  assert.equal(count("waterlogged_berry_bush"), 1);
  assert.equal(count("banana_plant"), 1);
  assert.equal(count("spreading_berry_bush"), 4);
  assert.equal(count("stationary_berry_bush"), 6);
  assert.equal(count("fruit_tree"), 8);
});

test("fruiting is calendar-driven and invalid months never produce harvests", () => {
  assert.equal(getFruitPlantLifecycle("cherry", 5), "fruiting");
  assert.equal(isFruitPlantHarvestable("cherry", 5), true);
  assert.equal(isFruitPlantHarvestable("cherry", 6), false);
  assert.equal(getFruitPlantLifecycle("cherry", 12), null);
  assert.equal(isFruitPlantHarvestable("unknown", 5), false);
});

test("spreading bushes retain official height limits", () => {
  assert.deepEqual(
    Object.fromEntries(["blackberry","raspberry","blueberry","elderberry"].map(id => [id, source[id].maxHeight])),
    { blackberry: 4, raspberry: 3, blueberry: 2, elderberry: 3 }
  );
});

test("all fruit plant products reference canonical TFC food item IDs", () => {
  for (const [id, profile] of Object.entries(source)) {
    assert.equal(profile.product, "tfc:food/" + id);
    assert.equal(FRUIT_PLANT_PROFILES[id].product, profile.product);
  }
});


test("fruit plant profiles and monthly lifecycle arrays are immutable", () => {
  assert.equal(Object.isFrozen(FRUIT_PLANT_PROFILES), true);
  for (const profile of Object.values(FRUIT_PLANT_PROFILES)) {
    assert.equal(Object.isFrozen(profile), true);
    assert.equal(Object.isFrozen(profile.lifecycle), true);
  }
  assert.throws(() => { FRUIT_PLANT_PROFILES.cherry.lifecycle[5] = "dormant"; }, TypeError);
});

test("fruit product IDs must match the plant's canonical food ID", () => {
  assert.deepEqual(validateFruitPlantProfiles({
    cranberry: { ...source.cranberry, product: "tfc:food/banana" }
  }), ["cranberry:invalid_product"]);
});

test("banana harvest yield is canonical and invalid yields are rejected", () => {
  assert.equal(source.banana.harvestYield, 3);
  assert.deepEqual(validateFruitPlantProfiles({
    banana: { ...source.banana, harvestYield: 0 }
  }), ["banana:invalid_harvest_yield"]);
  assert.deepEqual(validateFruitPlantProfiles({
    banana: { kind: "banana_plant", product: "tfc:food/banana", lifecycle: source.banana.lifecycle }
  }), ["banana:missing_harvest_yield"]);
});
