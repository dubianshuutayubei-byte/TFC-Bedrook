import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));

test("wild banana feature targets the registered banana plant block", () => {
  const block = read("../packs/behavior_pack/blocks/plant_banana_plant.json");
  const feature = read("../packs/behavior_pack/features/wild_banana_single_feature.json")["minecraft:single_block_feature"];
  assert.equal(feature.places_block, block["minecraft:block"].description.identifier);
  assert.equal(feature.enforce_survivability_rules, true);
  assert.equal(feature.enforce_placement_rules, true);
});

test("wild banana generation is limited to warm overworld biomes", () => {
  const rule = read("../packs/behavior_pack/feature_rules/wild_banana_rule.json")["minecraft:feature_rules"];
  assert.equal(rule.conditions.placement_pass, "surface_pass");
  const filters = rule.conditions["minecraft:biome_filter"];
  assert.ok(filters.some(filter => filter.value === "warm"));
  assert.ok(filters.some(filter => filter.value === "overworld"));
  assert.equal(rule.distribution.scatter_chance.denominator, 50);
});
