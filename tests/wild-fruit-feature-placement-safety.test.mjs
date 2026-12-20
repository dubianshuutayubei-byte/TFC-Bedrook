import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const plants = [
  ["blackberry", "blackberry_bush"],
  ["blueberry", "blueberry_bush"],
  ["bunchberry", "bunchberry_bush"],
  ["cloudberry", "cloudberry_bush"],
  ["cranberry", "cranberry_bush"],
  ["elderberry", "elderberry_bush"],
  ["gooseberry", "gooseberry_bush"],
  ["raspberry", "raspberry_bush"],
  ["snowberry", "snowberry_bush"],
  ["strawberry", "strawberry_bush"],
  ["wintergreen_berry", "wintergreen_berry_bush"],
  ["cherry_sapling", "cherry_sapling"],
  ["green_apple_sapling", "green_apple_sapling"],
  ["lemon_sapling", "lemon_sapling"],
  ["olive_sapling", "olive_sapling"],
  ["orange_sapling", "orange_sapling"],
  ["peach_sapling", "peach_sapling"],
  ["plum_sapling", "plum_sapling"],
  ["red_apple_sapling", "red_apple_sapling"]
];
const support = ["minecraft:grass_block", "minecraft:dirt", "minecraft:podzol", "minecraft:coarse_dirt"];
const replaceable = ["minecraft:air", "minecraft:short_grass", "minecraft:tall_grass"];

test("all 19 single-block wild fruit features use safe support and replacement constraints", () => {
  for (const [featureName, blockName] of plants) {
    const feature = read(`../packs/behavior_pack/features/wild_${featureName}_single_feature.json`)["minecraft:single_block_feature"];
    assert.equal(feature.places_block, `tfc:plant/${blockName}`, featureName + " target block");
    assert.equal(feature.enforce_survivability_rules, true, featureName + " survivability enforcement");
    assert.equal(feature.enforce_placement_rules, true, featureName + " placement enforcement");
    assert.deepEqual(feature.may_attach_to.top, support, featureName + " support surface");
    assert.deepEqual(feature.may_replace, replaceable, featureName + " replacement whitelist");
  }
});

test("wild banana column uses matching stages, bounded height, and safe placement constraints", () => {
  const feature = read("../packs/behavior_pack/features/wild_banana_column_feature.json")["minecraft:multipart_block_column_feature"];
  assert.equal(feature.base_block.name, "tfc:plant/banana_plant");
  assert.equal(feature.base_block.states["tfc:banana_stage"], 0);
  assert.equal(feature.middle_block.states["tfc:banana_stage"], 1);
  assert.equal(feature.frustum_block.states["tfc:banana_stage"], 1);
  assert.equal(feature.tip_block.states["tfc:banana_stage"], 2);
  assert.equal(feature.direction, "UP");
  assert.deepEqual(feature.height_range, { range_min: 6, range_max: 9 });
  assert.deepEqual(feature.may_place_on, support);
  assert.deepEqual(feature.may_replace, replaceable);
});
