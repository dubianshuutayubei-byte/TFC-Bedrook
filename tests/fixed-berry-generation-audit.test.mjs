import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const fixedBerries = [
  ["strawberry", "strawberry_bush", 8],
  ["snowberry", "snowberry_bush", 16],
  ["bunchberry", "bunchberry_bush", 16],
  ["gooseberry", "gooseberry_bush", 16],
  ["cloudberry", "cloudberry_bush", 16],
  ["wintergreen_berry", "wintergreen_berry_bush", 16],
];
const supportSurfaces = [
  "minecraft:grass_block",
  "minecraft:dirt",
  "minecraft:podzol",
  "minecraft:coarse_dirt",
];
const replaceable = ["minecraft:air", "minecraft:short_grass", "minecraft:tall_grass"];

test("all fixed wild berries have a complete block -> feature -> scatter -> rule chain", () => {
  for (const [plant, blockName] of fixedBerries) {
    const block = read(`../packs/behavior_pack/blocks/plant_${blockName}.json`);
    const single = read(`../packs/behavior_pack/features/wild_${plant}_single_feature.json`)[ "minecraft:single_block_feature" ];
    const scatter = read(`../packs/behavior_pack/features/wild_${plant}_scatter_feature.json`)[ "minecraft:scatter_feature" ];
    const rule = read(`../packs/behavior_pack/feature_rules/wild_${plant}_rule.json`)[ "minecraft:feature_rules" ];
    const blockId = block["minecraft:block"].description.identifier;
    assert.equal(blockId, `tfc:plant/${blockName}`, plant);
    assert.equal(single.places_block, blockId, plant);
    assert.equal(scatter.places_feature, `tfc:wild_${plant}_single_feature`, plant);
    assert.equal(rule.description.places_feature, `tfc:wild_${plant}_scatter_feature`, plant);
  }
});

test("fixed wild berries only place on supported soil and replace vegetation or air", () => {
  for (const [plant] of fixedBerries) {
    const feature = read(`../packs/behavior_pack/features/wild_${plant}_single_feature.json`)[ "minecraft:single_block_feature" ];
    assert.deepEqual(feature.may_attach_to.top, supportSurfaces, plant);
    assert.deepEqual(feature.may_replace, replaceable, plant);
    assert.equal(feature.enforce_survivability_rules, true, plant);
    assert.equal(feature.enforce_placement_rules, true, plant);
  }
});

test("fixed berry rules use the shared candidate habitat and their declared bounded rates", () => {
  for (const [plant, , denominator] of fixedBerries) {
    const rule = read(`../packs/behavior_pack/feature_rules/wild_${plant}_rule.json`)[ "minecraft:feature_rules" ];
    assert.equal(rule.conditions.placement_pass, "surface_pass", plant);
    assert.deepEqual(rule.conditions["minecraft:biome_filter"], [
      { test: "has_biome_tag", operator: "==", value: "tfc_small_bush_forest_habitat" },
    ], plant);
    assert.equal(rule.distribution.scatter_chance.numerator, 1, plant);
    assert.equal(rule.distribution.scatter_chance.denominator, denominator, plant);
  }
});

test("small-bush forest candidate tag is limited to custom biomes with forest-like replacement targets", () => {
  const source = read("../packs/behavior_pack/data/biome-placement-profiles.json");
  const forestLikeTargets = new Set(["forest", "birch_forest", "taiga", "windswept_forest", "grove"]);
  const expected = source.profiles
    .filter(profile => profile.targets.some(target => forestLikeTargets.has(target)))
    .map(profile => profile.id)
    .sort();
  const actual = source.profiles
    .filter(profile => profile.tags.includes("tfc_small_bush_forest_habitat"))
    .map(profile => profile.id)
    .sort();
  assert.deepEqual(actual, expected);
  assert.deepEqual(actual, ["glaciated_mountains", "highlands", "old_mountains", "rolling_hills"]);
});
