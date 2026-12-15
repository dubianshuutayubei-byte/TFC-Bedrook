import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

test("mussel vegetation patch supplies all Bedrock patch configuration fields", () => {
  const patch = readJson("packs/behavior_pack/features/mussel_beach_patch_feature.json")["minecraft:vegetation_patch_feature"];
  for (const key of ["description", "replaceable_blocks", "ground_block", "vegetation_feature", "surface", "depth", "vertical_range", "vegetation_chance", "horizontal_radius", "extra_deep_block_chance", "extra_edge_column_chance", "waterlogged"]) {
    assert.ok(Object.hasOwn(patch, key), "missing vegetation patch field: " + key);
  }
  assert.equal(patch.description.identifier, "tfc:mussel_beach_patch_feature");
  assert.equal(patch.ground_block, "minecraft:sand");
  assert.equal(patch.vegetation_feature, "tfc:mussel_surface_block_feature");
  assert.equal(patch.surface, "floor");
  assert.equal(patch.depth, 1);
  assert.equal(patch.vertical_range, 5);
  assert.equal(patch.waterlogged, false);
  assert.deepEqual(patch.horizontal_radius, { range_min: 1, range_max: 3 });
});

test("mussel single block feature uses a valid air replacement allowlist", () => {
  const feature = readJson("packs/behavior_pack/features/mussel_surface_block_feature.json")["minecraft:single_block_feature"];
  assert.equal(feature.description.identifier, "tfc:mussel_surface_block_feature");
  assert.equal(feature.places_block, "tfc:groundcover/mussel");
  assert.deepEqual(feature.may_replace, ["minecraft:air"]);
});

test("feature rule is scoped to beach biome surface generation", () => {
  const rule = readJson("packs/behavior_pack/feature_rules/mussel_beach_rule.json")["minecraft:feature_rules"];
  assert.equal(rule.description.identifier, "tfc:mussel_beach_rule");
  assert.equal(rule.description.places_feature, "tfc:mussel_beach_patch_feature");
  assert.equal(rule.conditions.placement_pass, "surface_pass");
  assert.ok(rule.conditions["minecraft:biome_filter"].some((entry) => entry.test === "has_biome_tag" && entry.value === "beach"));
  assert.deepEqual(rule.distribution.scatter_chance, { numerator: 1, denominator: 12 });
});
