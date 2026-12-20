import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));

test("wild strawberry pilot feature references the registered plant block", () => {
  const block = read("../packs/behavior_pack/blocks/plant_strawberry_bush.json");
  const feature = read("../packs/behavior_pack/features/wild_strawberry_single_feature.json");
  assert.equal(block["minecraft:block"].description.identifier, "tfc:plant/strawberry_bush");
  assert.equal(feature["minecraft:single_block_feature"].places_block, block["minecraft:block"].description.identifier);
});

test("wild strawberry pilot only attaches above the declared soil surfaces", () => {
  const feature = read("../packs/behavior_pack/features/wild_strawberry_single_feature.json")["minecraft:single_block_feature"];
  assert.deepEqual(feature.may_attach_to.top, [
    "minecraft:grass_block", "minecraft:dirt", "minecraft:podzol", "minecraft:coarse_dirt",
  ]);
  assert.ok(feature.may_replace.includes("minecraft:air"));
  assert.equal(feature.enforce_survivability_rules, true);
  assert.equal(feature.enforce_placement_rules, true);
});

test("wild strawberry pilot is attached to the surface pass with a bounded scatter rate", () => {
  const rule = read("../packs/behavior_pack/feature_rules/wild_strawberry_rule.json")["minecraft:feature_rules"];
  assert.equal(rule.conditions.placement_pass, "surface_pass");
  assert.deepEqual(rule.conditions["minecraft:biome_filter"], [
    { test: "has_biome_tag", operator: "==", value: "tfc_small_bush_forest_habitat" },
  ]);
  assert.equal(rule.distribution.scatter_chance.numerator, 1);
  assert.equal(rule.distribution.scatter_chance.denominator, 8);
});
