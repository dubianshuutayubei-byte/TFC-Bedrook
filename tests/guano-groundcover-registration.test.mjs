import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

test("guano is registered as a thin groundcover block, not a full cube", () => {
  const block = readJson("packs/behavior_pack/blocks/groundcover_guano.json")["minecraft:block"];
  assert.equal(block.description.identifier, "tfc:groundcover/guano");
  assert.equal(block.components["minecraft:geometry"], "geometry.tfc.groundcover_guano");
  assert.deepEqual(block.components["minecraft:selection_box"], { origin: [-8, 0, -8], size: [16, 1, 16] });
  assert.equal(block.components["minecraft:collision_box"], false);
});

test("guano block geometry and terrain texture references resolve", () => {
  const block = readJson("packs/behavior_pack/blocks/groundcover_guano.json")["minecraft:block"];
  const geometryId = block.components["minecraft:geometry"];
  const geometry = readJson("packs/resource_pack/models/blocks/groundcover_guano.geo.json")["minecraft:geometry"];
  assert.equal(geometry[0].description.identifier, geometryId);
  const atlas = readJson("packs/resource_pack/textures/terrain_texture.json").texture_data;
  assert.ok(atlas[block.components["minecraft:material_instances"]["*"].texture]);
});
