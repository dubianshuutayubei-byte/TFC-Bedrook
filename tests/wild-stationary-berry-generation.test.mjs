import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const plants = ["snowberry", "bunchberry", "gooseberry", "cloudberry", "wintergreen_berry"];

test("stationary wild berry features reference registered plant blocks", () => {
  for (const plant of plants) {
    const block = read(`../packs/behavior_pack/blocks/plant_${plant}_bush.json`);
    const feature = read(`../packs/behavior_pack/features/wild_${plant}_single_feature.json`)[ "minecraft:single_block_feature" ];
    assert.equal(block["minecraft:block"].description.identifier, `tfc:plant/${plant}_bush`);
    assert.equal(feature.places_block, block["minecraft:block"].description.identifier);
    assert.equal(feature.enforce_survivability_rules, true);
    assert.equal(feature.enforce_placement_rules, true);
  }
});

test("stationary wild berry rules target TFC vegetation biomes with bounded placement", () => {
  for (const plant of plants) {
    const rule = read(`../packs/behavior_pack/feature_rules/wild_${plant}_rule.json`)["minecraft:feature_rules"];
    assert.equal(rule.conditions.placement_pass, "surface_pass");
    assert.deepEqual(rule.conditions["minecraft:biome_filter"], [
      { test: "has_biome_tag", operator: "==", value: "tfc_small_bush_forest_habitat" },
    ]);
    assert.equal(rule.distribution.scatter_chance.numerator, 1);
    assert.equal(rule.distribution.scatter_chance.denominator, 16);
  }
});
