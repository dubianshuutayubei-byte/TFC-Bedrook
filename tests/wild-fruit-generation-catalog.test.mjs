import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const root = new URL("../packs/behavior_pack/", import.meta.url);
const read = relative => JSON.parse(fs.readFileSync(new URL(relative, root), "utf8"));
const plants = [
  ...["strawberry", "snowberry", "bunchberry", "gooseberry", "cloudberry", "wintergreen_berry"].map(id => ({
    id, block: `blocks/plant_${id}_bush.json`, stem: `wild_${id}`,
  })),
  ...["blackberry", "raspberry", "blueberry", "elderberry"].map(id => ({
    id, block: `blocks/plant_${id}_bush.json`, stem: `wild_${id}`,
  })),
  ...["cherry", "green_apple", "lemon", "olive", "orange", "peach", "plum", "red_apple"].map(id => ({
    id, block: `blocks/plant_${id}_sapling.json`, stem: `wild_${id}_sapling`,
  })),
  { id: "banana", block: "blocks/plant_banana_plant.json", stem: "wild_banana" },
  { id: "cranberry", block: "blocks/plant_cranberry_bush.json", stem: "wild_cranberry" },
];

test("all twenty TFC fruit plants have a complete Bedrock feature chain", () => {
  assert.equal(plants.length, 20);
  for (const plant of plants) {
    const block = read(plant.block)["minecraft:block"].description.identifier;
    if (plant.id === "banana") {
      const column = read("features/wild_banana_column_feature.json")["minecraft:multipart_block_column_feature"];
      const scatter = read("features/wild_banana_scatter_feature.json")["minecraft:scatter_feature"];
      const rule = read("feature_rules/wild_banana_rule.json")["minecraft:feature_rules"];
      assert.equal(column.base_block.name, block);
      assert.equal(column.middle_block.name, block);
      assert.equal(column.frustum_block.name, block);
      assert.equal(column.tip_block.name, block);
      assert.equal(scatter.places_feature, "tfc:wild_banana_column_feature");
      assert.equal(rule.description.places_feature, scatter.description.identifier);
      continue;
    }
    const single = read(`features/${plant.stem}_single_feature.json`)["minecraft:single_block_feature"];
    const scatter = read(`features/${plant.stem}_scatter_feature.json`)["minecraft:scatter_feature"];
    const rule = read(`feature_rules/${plant.stem}_rule.json`)["minecraft:feature_rules"];
    assert.equal(single.places_block, block, plant.id + " block reference");
    assert.equal(scatter.places_feature, single.description.identifier, plant.id + " scatter reference");
    assert.equal(rule.description.places_feature, scatter.description.identifier, plant.id + " rule reference");
    assert.equal(single.enforce_survivability_rules, true, plant.id + " survivability");
    assert.equal(single.enforce_placement_rules, true, plant.id + " placement");
  }
});


test("all wild fruit single-block features use the shared natural ground and vegetation replacement contract", () => {
  const expectedTop = [
    "minecraft:grass_block",
    "minecraft:dirt",
    "minecraft:podzol",
    "minecraft:coarse_dirt",
  ];
  const expectedReplace = [
    "minecraft:air",
    "minecraft:short_grass",
    "minecraft:tall_grass",
  ];

  for (const plant of plants) {
    if (plant.id === "banana") {
      const column = read("features/wild_banana_column_feature.json")["minecraft:multipart_block_column_feature"];
      assert.deepEqual(column.may_place_on, expectedTop, "banana supported natural ground");
      assert.deepEqual(column.may_replace, expectedReplace, "banana replaceable vegetation");
      continue;
    }
    const single = read(`features/${plant.stem}_single_feature.json`)[ "minecraft:single_block_feature" ];
    assert.deepEqual(single.may_attach_to.top, expectedTop, plant.id + " supported natural ground");
    assert.equal(single.may_attach_to.min_sides_must_attach, 1, plant.id + " attachment requirement");
    assert.deepEqual(single.may_replace, expectedReplace, plant.id + " replaceable vegetation");
    assert.equal(single.may_attach_to.auto_rotate, false, plant.id + " stable feature orientation");
  }
});
