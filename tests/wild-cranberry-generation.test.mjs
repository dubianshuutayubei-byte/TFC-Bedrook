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

test("wild cranberry generation uses an explicit custom river habitat tag", () => {
  const rule = read("../packs/behavior_pack/feature_rules/wild_cranberry_rule.json")["minecraft:feature_rules"];
  assert.equal(rule.conditions.placement_pass, "surface_pass");
  assert.deepEqual(rule.conditions["minecraft:biome_filter"], [
    { test: "has_biome_tag", operator: "==", value: "tfc_river_fruit_habitat" },
  ]);
  const river = read("../packs/behavior_pack/biomes/river.json")["minecraft:biome"];
  assert.ok(river.components["minecraft:tags"].tags.includes("tfc_river_fruit_habitat"));
  assert.equal(rule.distribution.scatter_chance.denominator, 16);
});


test("cranberry generation and survival require water on at least one adjacent face", () => {
  const block = read("../packs/behavior_pack/blocks/plant_cranberry_bush.json")["minecraft:block"];
  const filter = block.components["minecraft:placement_filter"];
  assert.deepEqual(filter.conditions, [{
    allowed_faces: ["north", "south", "east", "west", "up", "down"],
    block_filter: ["minecraft:water", "minecraft:flowing_water"],
  }]);

  const feature = read("../packs/behavior_pack/features/wild_cranberry_single_feature.json")["minecraft:single_block_feature"];
  assert.equal(feature.enforce_placement_rules, true);
  assert.equal(feature.enforce_survivability_rules, true);
});
