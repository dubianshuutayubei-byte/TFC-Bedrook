import test from "node:test";
import assert from "node:assert/strict";
import { compileOreVeinFeature, buildOreVeinFeatureFiles } from "../tools/generate-ore-vein-features.mjs";

test("ore feature compiler preserves every single-output host replacement", () => {
  const result = compileOreVeinFeature({
    id: "sample_ore", size: 12, replacementGroups: [
      { replace: ["tfc:rock/raw/shale"], with: [{ block: "tfc:ore/sample/shale" }] },
      { replace: ["tfc:rock/raw/slate", "tfc:rock/raw/phyllite"], with: [{ weight: 1, block: "tfc:ore/sample/slate" }] },
    ],
  });
  const feature = result["minecraft:ore_feature"];
  assert.equal(feature.description.identifier, "tfc:ore_vein_sample_ore_feature");
  assert.equal(feature.count, 12);
  assert.deepEqual(feature.replace_rules[1].may_replace, ["tfc:rock/raw/slate", "tfc:rock/raw/phyllite"]);
});

test("ore feature compiler rejects weighted or multiple outputs", () => {
  assert.throws(() => compileOreVeinFeature({
    id: "weighted", size: 8,
    replacementGroups: [{ replace: ["tfc:rock/raw/gabbro"], with: [
      { weight: 15, block: "tfc:ore/poor/gabbro" },
      { weight: 85, block: "tfc:ore/rich/gabbro" },
    ] }],
  }), /weighted\/multiple-output/);
});

test("feature file builder withholds pipes, weighted profiles and indicator-only deposits", () => {
  const files = buildOreVeinFeatureFiles({ veins: [
    { id: "simple", type: "disc", size: 8, replacementGroups: [{ replace: ["tfc:rock/raw/shale"], with: [{ block: "tfc:ore/test/shale" }] }] },
    { id: "pipe", type: "pipe", size: 8, replacementGroups: [{ replace: ["tfc:rock/raw/gabbro"], with: [{ block: "tfc:ore/test/gabbro" }] }] },
    { id: "weighted", type: "cluster", size: 8, replacementGroups: [{ replace: ["tfc:rock/raw/gabbro"], with: [{ weight: 2, block: "tfc:ore/test/gabbro" }] }] },
    { id: "indicator", type: "kaolin_disc", size: 8, replacementGroups: [] },
  ] });
  assert.deepEqual(Object.keys(files), ["ore_vein_simple_feature.json"]);
});
