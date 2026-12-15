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

test("cave guano feature only replaces air and attaches to supported rock floors", () => {
  const feature = readJson("packs/behavior_pack/features/guano_cave_feature.json")["minecraft:single_block_feature"];
  assert.equal(feature.description.identifier, "tfc:guano_cave_feature");
  assert.equal(feature.places_block, "tfc:groundcover/guano");
  assert.deepEqual(feature.may_replace, ["minecraft:air"]);
  assert.equal(feature.may_attach_to.min_sides_must_attach, 1);
  assert.equal(feature.may_attach_to.bottom.length, 21);
  assert.ok(feature.may_attach_to.bottom.includes("tfc:rock/raw/granite"));
  assert.equal(feature.enforce_survivability_rules, true);

  const rule = readJson("packs/behavior_pack/feature_rules/guano_cave_rule.json")["minecraft:feature_rules"];
  assert.equal(rule.description.places_feature, "tfc:guano_cave_feature");
  assert.equal(rule.conditions.placement_pass, "underground_pass");
  assert.deepEqual(rule.distribution.y.extent, [-56, 40]);
});
