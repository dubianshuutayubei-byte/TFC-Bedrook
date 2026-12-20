import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const reference = JSON.parse(fs.readFileSync(new URL("../packs/behavior_pack/data/wild-fixed-berry-worldgen-reference.json", import.meta.url), "utf8"));
const bp = new URL("../packs/behavior_pack/", import.meta.url);
const read = relative => JSON.parse(fs.readFileSync(new URL(relative, bp), "utf8"));

test("official TFC fixed berry source profiles are complete and internally valid", () => {
  assert.equal(reference.schemaVersion, 1);
  assert.equal(reference.source.branch, "1.21.x");
  const expected = ["strawberry", "snowberry", "bunchberry", "gooseberry", "cloudberry", "wintergreen_berry"];
  assert.deepEqual(Object.keys(reference.entries).sort(), expected.sort());

  for (const [name, profile] of Object.entries(reference.entries)) {
    assert.ok(profile.minTemperatureC < profile.maxTemperatureC, name + " temperature interval");
    assert.ok(profile.minGroundwater <= profile.maxGroundwater, name + " groundwater interval");
    assert.equal(profile.minForest, 2, name + " minimum forest density");
    assert.equal(profile.maxForest, 4, name + " maximum forest density");
    assert.equal(profile.rarityChance, 30, name + " rarity");
    assert.equal(profile.patchTries, 4, name + " patch tries");
    assert.equal(profile.xzSpread, 4, name + " patch horizontal spread");
    assert.equal(profile.ySpread, 1, name + " patch vertical spread");
  }
});

test("Bedrock fixed berry rules remain explicitly compatibility approximations", () => {
  const expectedRates = { strawberry: 8, snowberry: 16, bunchberry: 16, gooseberry: 16, cloudberry: 16, wintergreen_berry: 16 };
  for (const [name, denominator] of Object.entries(expectedRates)) {
    const rule = read(`feature_rules/wild_${name}_rule.json`)[ "minecraft:feature_rules" ];
    assert.equal(rule.distribution.scatter_chance.numerator, 1, name + " numerator");
    assert.equal(rule.distribution.scatter_chance.denominator, denominator, name + " current approximation rate");
    assert.deepEqual(rule.conditions["minecraft:biome_filter"], [
      { test: "has_biome_tag", operator: "==", value: "tfc_small_bush_forest_habitat" },
    ], name + " forest habitat candidate filter");
  }
});

test("Bedrock fixed berry scatter features approximate official four-try compact patches", () => {
  for (const name of ["strawberry", "snowberry", "bunchberry", "gooseberry", "cloudberry", "wintergreen_berry"]) {
    const feature = read(`features/wild_${name}_scatter_feature.json`)[ "minecraft:scatter_feature" ];
    assert.equal(feature.distribution.iterations, 4, name + " patch attempts");
    for (const axis of ["x", "z"]) {
      assert.deepEqual(feature.distribution[axis], { distribution: "uniform", extent: [-4, 4] }, name + " " + axis + " patch spread");
    }
    assert.deepEqual(feature.distribution.y, { distribution: "uniform", extent: [-1, 1] }, name + " vertical patch spread");
  }
});
