import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

test("guano generation is limited to the underground placement pass", () => {
  const rule = read("packs/behavior_pack/feature_rules/guano_cave_rule.json")["minecraft:feature_rules"];
  assert.equal(rule.conditions.placement_pass, "underground_pass");
  assert.equal(rule.description.places_feature, "tfc:guano_scatter_feature");
  assert.equal(rule.distribution.iterations, 1);
  assert.deepEqual(rule.distribution.scatter_chance, { numerator: 1, denominator: 8 });
});

test("guano scatter attempts stay within the documented cave search band", () => {
  const scatter = read("packs/behavior_pack/features/guano_scatter_feature.json")["minecraft:scatter_feature"];
  assert.equal(scatter.places_feature, "tfc:guano_search_feature");
  assert.equal(scatter.distribution.iterations, 3);
  assert.equal(scatter.distribution.scatter_chance, 100);
  assert.deepEqual(scatter.distribution.y.extent, [12, 48]);
  assert.deepEqual(scatter.distribution.x.extent, [0, 15]);
  assert.deepEqual(scatter.distribution.z.extent, [0, 15]);
});

test("guano search only looks downward and never replaces non-air blocks", () => {
  const search = read("packs/behavior_pack/features/guano_search_feature.json")["minecraft:search_feature"];
  const single = read("packs/behavior_pack/features/guano_single_feature.json")["minecraft:single_block_feature"];
  assert.equal(search.search_axis, "-y");
  assert.deepEqual(search.search_volume.min, [0, -8, 0]);
  assert.deepEqual(search.search_volume.max, [0, 0, 0]);
  assert.equal(search.required_successes, 1);
  assert.deepEqual(single.may_replace, ["minecraft:air"]);
  assert.equal(single.enforce_placement_rules, true);
  assert.equal(single.enforce_survivability_rules, true);
  assert.ok(single.may_attach_to.bottom.includes("minecraft:stone"));
});

test("the cave approximation does not depend on the deferred custom TFC biome generator", () => {
  const rule = read("packs/behavior_pack/feature_rules/guano_cave_rule.json")["minecraft:feature_rules"];
  assert.equal(rule.conditions.placement_pass, "underground_pass");
  assert.equal(Object.hasOwn(rule.conditions, "minecraft:biome_filter"), false);
});
