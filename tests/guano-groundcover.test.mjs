import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

test("guano is a registered placeable groundcover block", () => {
  const item = readJson("packs/behavior_pack/items/groundcover_guano.json")["minecraft:item"];
  const block = readJson("packs/behavior_pack/blocks/groundcover_guano.json")["minecraft:block"];
  assert.equal(item.description.identifier, "tfc:groundcover/guano");
  assert.equal(item.components["minecraft:block_placer"].block, "tfc:groundcover/guano");
  assert.equal(block.description.identifier, "tfc:groundcover/guano");
  assert.equal(block.components["minecraft:geometry"], "minecraft:geometry.cross");
  assert.equal(block.components["minecraft:material_instances"]["*"].texture, "tfc_groundcover_guano");
});

test("guano cave generation resolves through a sparse floor-attached search chain", () => {
  const single = readJson("packs/behavior_pack/features/guano_single_feature.json")["minecraft:single_block_feature"];
  const search = readJson("packs/behavior_pack/features/guano_search_feature.json")["minecraft:search_feature"];
  const scatter = readJson("packs/behavior_pack/features/guano_scatter_feature.json")["minecraft:scatter_feature"];
  const rule = readJson("packs/behavior_pack/feature_rules/guano_cave_rule.json")["minecraft:feature_rules"];
  assert.equal(single.places_block, "tfc:groundcover/guano");
  assert.ok(single.may_replace.includes("minecraft:air"));
  assert.ok(single.may_attach_to.bottom.includes("minecraft:stone"));
  assert.equal(search.places_feature, "tfc:guano_single_feature");
  assert.equal(search.search_axis, "-y");
  assert.deepEqual(search.search_volume.min, [0, -12, 0]);
  assert.deepEqual(search.search_volume.max, [0, 0, 0]);
  assert.equal(scatter.places_feature, "tfc:guano_search_feature");
  assert.equal(scatter.distribution.iterations, 24);
  assert.deepEqual(scatter.distribution.x.extent, [-4, 4]);
  assert.deepEqual(scatter.distribution.y.extent, [0, 1]);
  assert.deepEqual(scatter.distribution.z.extent, [-4, 4]);
  assert.equal(rule.description.places_feature, "tfc:guano_scatter_feature");
  assert.equal(rule.conditions.placement_pass, "underground_pass");
  assert.equal(rule.distribution.scatter_chance.numerator, 1);
  assert.equal(rule.distribution.scatter_chance.denominator, 5000);
});

test("guano groundcover texture and Japanese block name are registered", () => {
  const atlas = readJson("packs/resource_pack/textures/terrain_texture.json").texture_data;
  const lang = readFileSync(join(root, "packs/resource_pack/texts/ja_JP.lang"), "utf8");
  assert.ok(atlas.tfc_groundcover_guano);
  assert.ok(existsSync(join(root, "packs/resource_pack/textures/blocks/tfc_groundcover_guano.png")));
  assert.ok(existsSync(join(root, "packs/resource_pack/textures/items/tfc_groundcover_guano.png")));
  assert.match(lang, /^tile\.tfc:groundcover\/guano\.name=グアノ$/m);
});
