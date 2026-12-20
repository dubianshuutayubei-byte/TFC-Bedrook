import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const bp = new URL("../packs/behavior_pack/", import.meta.url);
const read = relative => JSON.parse(fs.readFileSync(new URL(relative, bp), "utf8"));

const expectedRules = {
  banana: ["tfc_warm_fruit_habitat", 50],
  blackberry: ["tfc_wild_blackberry", 20],
  blueberry: ["tfc_wild_blueberry", 20],
  bunchberry: ["tfc_small_bush_forest_habitat", 16],
  cherry_sapling: ["tfc_wild_cherry", 50],
  cloudberry: ["tfc_small_bush_forest_habitat", 16],
  cranberry: ["tfc_river_fruit_habitat", 16],
  elderberry: ["tfc_wild_elderberry", 20],
  gooseberry: ["tfc_small_bush_forest_habitat", 16],
  green_apple_sapling: ["tfc_wild_green_apple", 50],
  lemon_sapling: ["tfc_wild_lemon", 50],
  olive_sapling: ["tfc_wild_olive", 50],
  orange_sapling: ["tfc_wild_orange", 50],
  peach_sapling: ["tfc_wild_peach", 50],
  plum_sapling: ["tfc_wild_plum", 50],
  raspberry: ["tfc_wild_raspberry", 20],
  red_apple_sapling: ["tfc_wild_red_apple", 50],
  snowberry: ["tfc_small_bush_forest_habitat", 16],
  strawberry: ["tfc_small_bush_forest_habitat", 8],
  wintergreen_berry: ["tfc_small_bush_forest_habitat", 16],
};

test("all twenty wild fruit feature rules preserve their species habitat and bounded placement rate", () => {
  assert.equal(Object.keys(expectedRules).length, 20);

  for (const [plant, [habitatTag, denominator]] of Object.entries(expectedRules)) {
    const rule = read(`feature_rules/wild_${plant}_rule.json`)[ "minecraft:feature_rules" ];

    assert.equal(rule.description.identifier, `tfc:wild_${plant}_rule`, plant + " identifier");
    assert.equal(rule.description.places_feature, `tfc:wild_${plant}_scatter_feature`, plant + " scatter link");
    assert.equal(rule.conditions.placement_pass, "surface_pass", plant + " placement pass");
    assert.deepEqual(rule.conditions["minecraft:biome_filter"], [
      { test: "has_biome_tag", operator: "==", value: habitatTag },
    ], plant + " habitat filter");
    assert.equal(rule.distribution.iterations, 1, plant + " iteration count");
    assert.equal(rule.distribution.scatter_chance.numerator, 1, plant + " chance numerator");
    assert.equal(rule.distribution.scatter_chance.denominator, denominator, plant + " chance denominator");
    assert.deepEqual(rule.distribution.x, { distribution: "uniform", extent: [0, 15] }, plant + " X chunk spread");
    assert.equal(rule.distribution.y, 0, plant + " surface Y offset");
    assert.deepEqual(rule.distribution.z, { distribution: "uniform", extent: [0, 15] }, plant + " Z chunk spread");
  }
});
