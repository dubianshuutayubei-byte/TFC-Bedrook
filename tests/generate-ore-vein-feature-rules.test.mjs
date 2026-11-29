import test from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compileOreVeinFeatureRule, buildOreVeinFeatureRuleFiles } from "../tools/generate-ore-vein-feature-rules.mjs";

test("feature rule preserves TFC chunk rarity as a one-over-N scatter chance", () => {
  const rule = compileOreVeinFeatureRule({
    id: "sample_ore", rarity: 25, minY: -32, maxY: 48,
    placementGroups: ["veins"],
  })["minecraft:feature_rules"];
  assert.equal(rule.description.identifier, "tfc:ore_vein_sample_ore_rule");
  assert.equal(rule.description.places_feature, "tfc:ore_vein_sample_ore_feature");
  assert.deepEqual(rule.conditions["minecraft:biome_filter"], [
    { test: "has_biome_tag", operator: "==", value: "tfc_veins" },
  ]);
  assert.deepEqual(rule.distribution.scatter_chance, { numerator: 1, denominator: 25 });
  assert.deepEqual(rule.distribution.y, { distribution: "uniform", extent: [-32, 48] });
});

test("specific TFC placement groups take precedence over the general veins group", () => {
  const rule = compileOreVeinFeatureRule({
    id: "highland_ore", rarity: 10, minY: 90, maxY: 240,
    placementGroups: ["veins", "montane"],
  })["minecraft:feature_rules"];
  assert.equal(rule.conditions["minecraft:biome_filter"][0].value, "tfc_montane_veins");
});

test("Bedrock Overworld lower Y bound is clamped without changing valid source bounds", () => {
  const rule = compileOreVeinFeatureRule({
    id: "deep_ore", rarity: 8, minY: -70, maxY: -10, placementGroups: ["veins"],
  })["minecraft:feature_rules"];
  assert.deepEqual(rule.distribution.y, { distribution: "uniform", extent: [-64, -10] });
});

test("feature rule compiler rejects projected and invalid profiles", () => {
  assert.throws(() => compileOreVeinFeatureRule({
    id: "projected", rarity: 10, minY: -20, maxY: -5, project: true,
    placementGroups: ["veins"],
  }), /surface-relative/);
  assert.throws(() => compileOreVeinFeatureRule({
    id: "bad", rarity: 0, minY: 5, maxY: 1, placementGroups: ["veins"],
  }), /invalid rarity/);
});

test("rule builder only emits rules for available feature definitions and supported profiles", () => {
  const files = buildOreVeinFeatureRuleFiles({ veins: [
    { id: "plain", rarity: 10, minY: -10, maxY: 20, placementGroups: ["veins"] },
    { id: "projected", rarity: 10, minY: -20, maxY: -5, project: true, placementGroups: ["veins"] },
    { id: "pipe", rarity: 10, minY: -20, maxY: 20, placementGroups: ["veins"] },
  ] }, ["ore_vein_plain_feature.json", "ore_vein_projected_feature.json"]);
  assert.deepEqual(Object.keys(files), ["ore_vein_plain_rule.json"]);
});


test("weighted profiles attach their scatter wrapper rather than a nonexistent direct ore feature", () => {
  const files = buildOreVeinFeatureRuleFiles({ veins: [
    { id: "weighted", rarity: 12, minY: -30, maxY: 10, type: "cluster",
      placementGroups: ["veins"], replacementGroups: [{ replace: ["tfc:rock/raw/granite"],
        with: [{ weight: 2, block: "tfc:ore/poor/granite" }, { weight: 1, block: "tfc:ore/rich/granite" }] }] },
  ] }, ["ore_vein_weighted_scatter_feature.json"]);
  const rule = JSON.parse(files["ore_vein_weighted_rule.json"])["minecraft:feature_rules"];
  assert.equal(rule.description.places_feature, "tfc:ore_vein_weighted_scatter_feature");
});

test("official TFC catalogue emits only deterministic, matching feature rules", async () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const source = JSON.parse(await readFile(path.join(root, "packs/behavior_pack/data/ore-vein-profiles-1.21x.json"), "utf8"));
  const featureNames = await readdir(path.join(root, "packs/behavior_pack/features"));
  const generated = buildOreVeinFeatureRuleFiles(source, featureNames);
  assert.equal(Object.keys(generated).length, 42);
  const actualNames = (await readdir(path.join(root, "packs/behavior_pack/feature_rules"))).filter(name => name.startsWith("ore_vein_") && name.endsWith("_rule.json"));
  assert.deepEqual(actualNames.sort(), Object.keys(generated).sort());
  for (const [name, expected] of Object.entries(generated)) {
    const actual = await readFile(path.join(root, "packs/behavior_pack/feature_rules", name), "utf8");
    assert.equal(actual, expected, name);
    const rule = JSON.parse(actual)["minecraft:feature_rules"];
    assert.equal(rule.description.identifier, `tfc:${name.slice(0, -5)}`);
    assert.match(rule.description.places_feature, /^tfc:ore_vein_[a-z0-9_]+_(?:feature|scatter_feature)$/);
  }
});

test("weighted profiles attach their scatter wrapper rather than a nonexistent direct ore feature", () => {
  const files = buildOreVeinFeatureRuleFiles({ veins: [
    { id: "weighted", rarity: 12, minY: 10, maxY: 80, placementGroups: ["veins"] },
  ] }, ["ore_vein_weighted_scatter_feature.json"]);
  const rule = JSON.parse(files["ore_vein_weighted_rule.json"])["minecraft:feature_rules"];
  assert.equal(rule.description.places_feature, "tfc:ore_vein_weighted_scatter_feature");
});
