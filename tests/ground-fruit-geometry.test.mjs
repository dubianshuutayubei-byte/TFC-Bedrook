import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => JSON.parse(readFileSync(new URL("../" + path, import.meta.url), "utf8"));

test("pumpkin and melon fruit blocks use distinct compact harvestable geometry", () => {
  const geometry = read("packs/resource_pack/models/blocks/ground_fruit.geo.json");
  const entries = geometry["minecraft:geometry"];
  for (const [name, identifier] of [
    ["pumpkin_fruit", "geometry.tfc.pumpkin_fruit"],
    ["melon_fruit", "geometry.tfc.melon_fruit"]
  ]) {
    const block = read("packs/behavior_pack/blocks/" + name + ".json")["minecraft:block"];
    const components = block.components;
    assert.deepEqual(components["minecraft:geometry"], { identifier });
    assert.equal(components["minecraft:collision_box"], false);
    assert.deepEqual(components["minecraft:selection_box"], { origin: [1, 0, 1], size: [14, 14, 14] });
    const model = entries.find(entry => entry.description.identifier === identifier);
    assert.ok(model, name + " geometry exists");
    const cubes = model.bones.flatMap(bone => bone.cubes ?? []);
    assert.ok(cubes.length >= 3, name + " has a shaped body");
    assert.ok(cubes.every(cube => cube.size.every(value => value > 0 && value < 16)), name + " avoids full-block cubes");
  }
});
