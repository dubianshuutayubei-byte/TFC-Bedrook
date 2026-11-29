import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compileWeightedOreVeinFeatureChain, buildWeightedOreVeinFeatureFiles } from "../tools/generate-weighted-ore-vein-features.mjs";

test("weighted output chain preserves host-specific weighted block choices", () => {
  const files = compileWeightedOreVeinFeatureChain({
    id: "sample_ore", type: "cluster", size: 12, density: 0.4,
    replacementGroups: [
      { replace: ["tfc:rock/raw/granite"], with: [
        { weight: 35, block: "tfc:ore/poor/granite" },
        { weight: 65, block: "tfc:ore/rich/granite" },
      ] },
      { replace: ["tfc:rock/raw/diorite"], with: [
        { block: "tfc:ore/poor/diorite" },
        { weight: 3, block: "tfc:ore/rich/diorite" },
      ] },
    ],
  });
  const host = files["ore_vein_sample_ore_host_0_feature.json"]["minecraft:single_block_feature"];
  assert.deepEqual(host.places_block, [
    { block: "tfc:ore/poor/granite", weight: 35 },
    { block: "tfc:ore/rich/granite", weight: 65 },
  ]);
  assert.deepEqual(host.may_replace, ["tfc:rock/raw/granite"]);
  const aggregate = files["ore_vein_sample_ore_aggregate_feature.json"]["minecraft:aggregate_feature"];
  assert.equal(aggregate.features.length, 2);
  const scatter = files["ore_vein_sample_ore_scatter_feature.json"]["minecraft:scatter_feature"];
  assert.equal(scatter.distribution.iterations, 12);
  assert.equal(scatter.distribution.x.distribution, "gaussian");
});

test("disc scatter is flatter vertically and overlapping host groups are rejected", () => {
  const files = compileWeightedOreVeinFeatureChain({
    id: "flat_ore", type: "disc", size: 10, height: 4,
    replacementGroups: [{ replace: ["tfc:rock/raw/shale"], with: [
      { weight: 1, block: "tfc:ore/a/shale" }, { weight: 1, block: "tfc:ore/b/shale" },
    ] }],
  });
  const scatter = files["ore_vein_flat_ore_scatter_feature.json"]["minecraft:scatter_feature"];
  assert.deepEqual(scatter.distribution.y.extent, [-2, 2]);
  assert.throws(() => compileWeightedOreVeinFeatureChain({
    id: "overlap", size: 8, type: "cluster",
    replacementGroups: [
      { replace: ["tfc:rock/raw/shale"], with: [{ block: "tfc:ore/a/shale" }, { block: "tfc:ore/b/shale" }] },
      { replace: ["tfc:rock/raw/shale"], with: [{ block: "tfc:ore/c/shale" }, { block: "tfc:ore/d/shale" }] },
    ],
  }), /overlapping host/);
});

test("weighted feature builder emits only valid non-pipe weighted profiles", () => {
  const files = buildWeightedOreVeinFeatureFiles({ veins: [
    { id: "weighted", type: "cluster", size: 8, replacementGroups: [{ replace: ["tfc:rock/raw/granite"], with: [{ weight: 2, block: "tfc:ore/a/granite" }, { weight: 1, block: "tfc:ore/b/granite" }] }] },
    { id: "simple", type: "disc", size: 8, replacementGroups: [{ replace: ["tfc:rock/raw/shale"], with: [{ block: "tfc:ore/a/shale" }] }] },
    { id: "pipe", type: "pipe", size: null, replacementGroups: [{ replace: ["tfc:rock/raw/gabbro"], with: [{ weight: 2, block: "tfc:ore/a/gabbro" }, { weight: 1, block: "tfc:ore/b/gabbro" }] }] },
  ] });
  assert.deepEqual(Object.keys(files).sort(), [
    "ore_vein_weighted_aggregate_feature.json",
    "ore_vein_weighted_host_0_feature.json",
    "ore_vein_weighted_scatter_feature.json",
  ]);
});

test("official TFC weighted catalogue generates deterministic chains", async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const source = JSON.parse(await readFile(path.join(root, "packs/behavior_pack/data/ore-vein-profiles-1.21x.json"), "utf8"));
  const generated = buildWeightedOreVeinFeatureFiles(source);
  const scatterCount = Object.keys(generated).filter(name => name.endsWith("_scatter_feature.json")).length;
  assert.equal(scatterCount, 27);
  const featureDir = path.join(root, "packs/behavior_pack/features");
  for (const [name, expected] of Object.entries(generated)) {
    const actual = await readFile(path.join(featureDir, name), "utf8");
    assert.equal(actual, expected, name);
    const parsed = JSON.parse(actual);
    const type = Object.keys(parsed).find(key => key.startsWith("minecraft:"));
    assert.ok(type, name);
    assert.equal(parsed[type].description.identifier, `tfc:${name.slice(0, -5)}`);
  }
  const weightedProfileIds = source.veins
    .filter(profile => profile.type !== "pipe" && (profile.replacementGroups ?? []).some(group =>
      (group.with ?? []).length > 1 || (group.with ?? []).some(output => Number(output.weight ?? 1) !== 1)
    ))
    .map(profile => `ore_vein_${profile.id}_`);
  const actualGenerated = (await readdir(featureDir)).filter(name => weightedProfileIds.some(prefix => name.startsWith(prefix)));
  assert.deepEqual(actualGenerated.sort(), Object.keys(generated).sort());
});
