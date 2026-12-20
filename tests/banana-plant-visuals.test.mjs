import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));

test("banana plant uses a dedicated model with lifecycle-driven visible parts", () => {
  const block = read("../packs/behavior_pack/blocks/plant_banana_plant.json")["minecraft:block"];
  const geometry = read("../packs/resource_pack/models/blocks/banana_plant.geo.json")["minecraft:geometry"][0];
  assert.equal(block.components["minecraft:geometry"].identifier, geometry.description.identifier);
  assert.deepEqual(Object.keys(block.components["minecraft:geometry"].bone_visibility).sort(), ["banana_bunch", "banana_flower", "banana_fruits"]);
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
