import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));

test("banana plant uses a dedicated model with lifecycle-driven visible parts", () => {
  const block = read("../packs/behavior_pack/blocks/plant_banana_plant.json")["minecraft:block"];
  const geometry = read("../packs/resource_pack/models/blocks/banana_plant.geo.json")["minecraft:geometry"][0];
  assert.equal(block.components["minecraft:geometry"].identifier, geometry.description.identifier);
  assert.deepEqual(Object.keys(block.components["minecraft:geometry"].bone_visibility).sort(), ["banana_bunch", "banana_flower", "banana_fruits", "banana_leaf_back", "banana_leaf_left", "banana_leaf_right", "banana_stem", "banana_trunk_stage_0", "banana_trunk_stage_1", "banana_trunk_stage_2"]);
  assert.ok(geometry.bones.some(bone => bone.name === "banana_stem"));
  assert.ok(geometry.bones.some(bone => bone.name === "banana_leaf_left"));
  assert.ok(geometry.bones.some(bone => bone.name === "banana_leaf_right"));
});

test("banana lifecycle maps to bunch and fruit visual stages", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /healthy:"developing",flowering:"flowering",fruiting:"ripe"/);
  const block = read("../packs/behavior_pack/blocks/plant_banana_plant.json")["minecraft:block"];
  const visibility = block.components["minecraft:geometry"].bone_visibility;
  assert.match(visibility.banana_bunch, /developing/);
  assert.match(visibility.banana_bunch, /ripe/);
  assert.match(visibility.banana_flower, /flowering/);
  assert.match(visibility.banana_fruits, /ripe/);
});

test("banana plant uses its own texture atlas entry and separated UV regions", () => {
  const block = read("../packs/behavior_pack/blocks/plant_banana_plant.json")["minecraft:block"];
  const atlas = read("../packs/resource_pack/textures/terrain_texture.json").texture_data;
  const geometry = read("../packs/resource_pack/models/blocks/banana_plant.geo.json")["minecraft:geometry"][0];
  assert.equal(block.components["minecraft:material_instances"]["*"].texture, "tfc_banana_plant");
  assert.equal(atlas.tfc_banana_plant.textures, "textures/blocks/banana_plant");
  assert.equal(geometry.description.texture_width, 64);
  const uvByBone = Object.fromEntries(geometry.bones.map(bone => [bone.name, bone.cubes[0].uv[0]]));
  assert.equal(uvByBone.banana_stem, 0);
  assert.equal(uvByBone.banana_leaf_left, 16);
  assert.equal(uvByBone.banana_bunch, 32);
  assert.equal(uvByBone.banana_flower, 48);
});

test("banana plant texture is a valid 64x16 PNG", () => {
  const png = fs.readFileSync(new URL("../packs/resource_pack/textures/blocks/banana_plant.png", import.meta.url));
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.equal(png.readUInt32BE(16), 64);
  assert.equal(png.readUInt32BE(20), 16);
});

test("banana model supports TFC three-stage stalk segments", () => {
  const block = read("../packs/behavior_pack/blocks/plant_banana_plant.json")["minecraft:block"];
  const geometry = read("../packs/resource_pack/models/blocks/banana_plant.geo.json")["minecraft:geometry"][0];
  assert.deepEqual(block.description.states["tfc:banana_stage"], { values: { min: 0, max: 2 } });
  const names = new Set(geometry.bones.map(bone => bone.name));
  for (let stage = 0; stage <= 2; stage++) {
    assert.ok(names.has("banana_trunk_stage_" + stage));
    assert.match(block.components["minecraft:geometry"].bone_visibility["banana_trunk_stage_" + stage], new RegExp("== " + stage));
  }
  const visibility = block.components["minecraft:geometry"].bone_visibility;
  assert.equal(visibility.banana_stem, "false");
  assert.match(visibility.banana_leaf_left, />= 1/);
  assert.match(visibility.banana_bunch, /banana_stage.*== 2/);
  assert.match(visibility.banana_fruits, /banana_stage.*== 2/);
});

test("dead banana state suppresses leaves, flowers and fruit visuals", () => {
  const block = read("../packs/behavior_pack/blocks/plant_banana_plant.json")["minecraft:block"];
  const states = block.description.states;
  const visibility = block.components["minecraft:geometry"].bone_visibility;
  assert.deepEqual(states["tfc:banana_dead"], [false, true]);
  for (const part of ["banana_leaf_left", "banana_leaf_right", "banana_leaf_back", "banana_bunch", "banana_flower", "banana_fruits"]) {
    assert.match(visibility[part], /tfc:banana_dead/);
    assert.match(visibility[part], /== false/);
  }
});
