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

test("wild banana generation uses an explicit custom warm-fruit habitat tag", () => {
  const rule = read("../packs/behavior_pack/feature_rules/wild_banana_rule.json")["minecraft:feature_rules"];
  assert.equal(rule.conditions.placement_pass, "surface_pass");
  assert.deepEqual(rule.conditions["minecraft:biome_filter"], [
    { test: "has_biome_tag", operator: "==", value: "tfc_warm_fruit_habitat" },
  ]);
  const plateau = read("../packs/behavior_pack/biomes/plateau.json")["minecraft:biome"];
  assert.ok(plateau.components["minecraft:tags"].tags.includes("tfc_warm_fruit_habitat"));
  assert.equal(rule.distribution.scatter_chance.denominator, 50);
});
