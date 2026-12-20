import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const blockPath = new URL("../packs/behavior_pack/blocks/fruit_tree_branch.json", import.meta.url);
const geometryPath = new URL("../packs/resource_pack/models/blocks/fruit_tree_branch.geo.json", import.meta.url);
const atlasPath = new URL("../packs/resource_pack/textures/terrain_texture.json", import.meta.url);

test("fruit tree branch block declares six boolean connections and bounded metadata", async () => {
  const block = JSON.parse(await readFile(blockPath, "utf8"))["minecraft:block"];
  const states = block.description.states;
  for (const direction of ["north", "east", "south", "west", "up", "down"]) {
    assert.deepEqual(states[`tfc:branch_${direction}`], [false, true]);
  }
  assert.deepEqual(states["tfc:branch_stage"], { values: { min: 0, max: 3 } });
  assert.deepEqual(states["tfc:sapling_count"], { values: { min: 0, max: 3 } });
  assert.deepEqual(states["tfc:tree_species"], ["cherry", "green_apple", "lemon", "olive", "orange", "peach", "plum", "red_apple"]);
});

test("fruit tree branch geometry has a core and all six direction bones", async () => {
  const block = JSON.parse(await readFile(blockPath, "utf8"))["minecraft:block"];
  const geometry = JSON.parse(await readFile(geometryPath, "utf8"))["minecraft:geometry"][0];
  const boneNames = new Set(geometry.bones.map((bone) => bone.name));
  assert.equal(block.components["minecraft:geometry"].identifier, geometry.description.identifier);
  assert.ok(boneNames.has("branch_core"));
  for (const direction of ["north", "east", "south", "west", "up", "down"]) {
    const bone = `branch_${direction}`;
    assert.ok(boneNames.has(bone), `missing geometry bone: ${bone}`);
    assert.match(
      block.components["minecraft:geometry"].bone_visibility[bone],
      new RegExp(`query\\.block_state\\('tfc:branch_${direction}'\\)`)
    );
  }
});

test("fruit tree branch material references a registered terrain texture alias", async () => {
  const block = JSON.parse(await readFile(blockPath, "utf8"))["minecraft:block"];
  const atlas = JSON.parse(await readFile(atlasPath, "utf8"));
  const texture = block.components["minecraft:material_instances"]["*"].texture;
  assert.ok(atlas.texture_data[texture], `missing terrain texture alias: ${texture}`);
  const species = ["cherry", "green_apple", "lemon", "olive", "orange", "peach", "plum", "red_apple"];
  assert.equal(block.permutations.length, species.length);
  for (const id of species) {
    assert.ok(atlas.texture_data["tfc_fruit_tree_branch_" + id], "missing bark texture alias: " + id);
    assert.ok(block.permutations.some(p => p.condition.includes("'" + id + "'") && p.components["minecraft:material_instances"]["*"].texture === "tfc_fruit_tree_branch_" + id));
  }
});


test("fruit tree branch block declares a bounded body or growing-tip role", async () => {
  const block = JSON.parse(await readFile(blockPath, "utf8"))["minecraft:block"];
  assert.deepEqual(block.description.states["tfc:branch_role"], ["body", "growing_tip"]);
});
