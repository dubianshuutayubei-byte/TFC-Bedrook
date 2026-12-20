import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));

test("wild cranberry feature targets the registered cranberry bush", () => {
  const block = read("../packs/behavior_pack/blocks/plant_cranberry_bush.json");
  const feature = read("../packs/behavior_pack/features/wild_cranberry_single_feature.json")["minecraft:single_block_feature"];
  assert.equal(feature.places_block, block["minecraft:block"].description.identifier);
  assert.equal(feature.enforce_survivability_rules, true);
  assert.equal(feature.enforce_placement_rules, true);
});

test("wild cranberry generation is restricted to overworld wetland and river biome tags", () => {
  const rule = read("../packs/behavior_pack/feature_rules/wild_cranberry_rule.json")["minecraft:feature_rules"];
  assert.equal(rule.conditions.placement_pass, "surface_pass");
  const filters = rule.conditions["minecraft:biome_filter"];
  assert.ok(filters.some(filter => filter.value === "overworld"));
  const wetBiomes = filters.find(filter => filter.any_of)?.any_of ?? [];
  assert.deepEqual(wetBiomes.map(filter => filter.value).sort(), ["river", "shore", "swamp"]);
  assert.equal(rule.distribution.scatter_chance.denominator, 16);
});
