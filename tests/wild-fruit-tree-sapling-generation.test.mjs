import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const trees = ["cherry", "green_apple", "lemon", "olive", "orange", "peach", "plum", "red_apple"];

test("wild fruit sapling features target the registered sapling blocks", () => {
  for (const tree of trees) {
    const block = read(`../packs/behavior_pack/blocks/plant_${tree}_sapling.json`);
    const feature = read(`../packs/behavior_pack/features/wild_${tree}_sapling_single_feature.json`)["minecraft:single_block_feature"];
    assert.equal(feature.places_block, block["minecraft:block"].description.identifier);
    assert.equal(feature.enforce_survivability_rules, true);
    assert.equal(feature.enforce_placement_rules, true);
  }
});

test("wild fruit sapling rules use the vegetation biome tag", () => {
  for (const tree of trees) {
    const rule = read(`../packs/behavior_pack/feature_rules/wild_${tree}_sapling_rule.json`)["minecraft:feature_rules"];
    assert.equal(rule.conditions.placement_pass, "surface_pass");
    assert.equal(rule.conditions["minecraft:biome_filter"][0].value, `tfc_wild_${tree}`);
    assert.equal(rule.distribution.scatter_chance.denominator, 50);
  }
});
