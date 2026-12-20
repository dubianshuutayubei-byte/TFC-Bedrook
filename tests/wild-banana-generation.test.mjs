import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));

test("wild banana generation uses a 6-9 block multipart column with three visible stages", () => {
  const block = read("../packs/behavior_pack/blocks/plant_banana_plant.json");
  const feature = read("../packs/behavior_pack/features/wild_banana_column_feature.json")["minecraft:multipart_block_column_feature"];
  const id = block["minecraft:block"].description.identifier;
  assert.equal(feature.tip_block.name, id);
  assert.equal(feature.frustum_block.name, id);
  assert.equal(feature.middle_block.name, id);
  assert.equal(feature.base_block.name, id);
  assert.equal(feature.tip_block.states["tfc:banana_stage"], 2);
  assert.equal(feature.frustum_block.states["tfc:banana_stage"], 1);
  assert.equal(feature.middle_block.states["tfc:banana_stage"], 1);
  assert.equal(feature.base_block.states["tfc:banana_stage"], 0);
  assert.deepEqual(feature.height_range, { range_min: 6, range_max: 9 });
  assert.equal(feature.direction, "UP");
  assert.ok(feature.may_place_on.includes("minecraft:dirt"));
});

test("wild banana scatter feature references the multipart column", () => {
  const scatter = read("../packs/behavior_pack/features/wild_banana_scatter_feature.json")["minecraft:scatter_feature"];
  assert.equal(scatter.places_feature, "tfc:wild_banana_column_feature");
  assert.equal(scatter.project_input_to_floor, true);
});

test("wild banana generation remains restricted to the custom warm-fruit habitat", () => {
  const rule = read("../packs/behavior_pack/feature_rules/wild_banana_rule.json")["minecraft:feature_rules"];
  assert.equal(rule.conditions.placement_pass, "surface_pass");
  assert.deepEqual(rule.conditions["minecraft:biome_filter"], [
    { test: "has_biome_tag", operator: "==", value: "tfc_warm_fruit_habitat" },
  ]);
  const plateau = read("../packs/behavior_pack/biomes/plateau.json")["minecraft:biome"];
  assert.ok(plateau.components["minecraft:tags"].tags.includes("tfc_warm_fruit_habitat"));
  assert.equal(rule.distribution.scatter_chance.denominator, 50);
});

test("only the top banana segment runs fruit lifecycle and interactions use root soil climate", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.ok(runtime.includes("function bananaStalkRootBlock(block){"));
  assert.ok(runtime.includes('if(plantId==="banana"){'));
  assert.ok(runtime.includes('try{if(block.permutation.getState("tfc:banana_stage")!==2||block.permutation.getState("tfc:banana_dead")===true)return;}catch{return;}'));
  assert.ok(runtime.includes('const climateBlock=plantId==="banana"?bananaStalkRootBlock(block):block;'));
  assert.ok(runtime.includes("const ground=climateBlock.below();"));
  assert.ok(runtime.includes("fruitPlantClimate(block,plantId);"));
});

test("banana stalk climate deferrals never trigger death synchronization", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.ok(runtime.includes('if(plantId==="banana"&&climate.deferred)return;'));
  assert.ok(runtime.includes('if(plantId==="banana"&&climate.deferred){player.sendMessage('));
  assert.ok(runtime.includes('if(segments.length<6||segments[0].stage!==0'));
});
