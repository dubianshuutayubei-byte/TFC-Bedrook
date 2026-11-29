import test from "node:test";
import assert from "node:assert/strict";
import { auditWorldgen } from "../tools/audit-worldgen.mjs";

const feature = {
  path: "features/sample_ore_feature.json",
  data: {
    format_version: "1.13.0",
    "minecraft:ore_feature": {
      description: { identifier: "tfc:sample_ore_feature" },
      count: 8,
      replace_rules: [{ places_block: "tfc:ore/sample", may_replace: ["tfc:rock/raw/shale"] }],
    },
  },
};
const rule = {
  path: "feature_rules/sample_ore_rule.json",
  data: {
    format_version: "1.13.0",
    "minecraft:feature_rules": {
      description: { identifier: "tfc:sample_ore_rule", places_feature: "tfc:sample_ore_feature" },
      conditions: {
        placement_pass: "underground_pass",
        "minecraft:biome_filter": [{ test: "has_biome_tag", operator: "==", value: "tfc_veins" }],
      },
      distribution: {
        iterations: 1,
        scatter_chance: { numerator: 1, denominator: 20 },
        x: { distribution: "uniform", extent: [0, 15] },
        y: { distribution: "uniform", extent: [-32, 48] },
        z: { distribution: "uniform", extent: [0, 15] },
      },
    },
  },
};

test("worldgen audit accepts valid feature, rule, block and biome references", () => {
  const report = auditWorldgen({
    features: [feature], rules: [rule],
    blockIds: new Set(["tfc:ore/sample", "tfc:rock/raw/shale"]),
    biomeTags: new Set(["tfc_veins"]),
  });
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.warnings, []);
  assert.equal(report.referencedFeatureCount, 1);
});

test("worldgen audit reports missing block and feature references as errors", () => {
  const brokenRule = structuredClone(rule);
  brokenRule.data["minecraft:feature_rules"].description.places_feature = "tfc:missing_feature";
  const report = auditWorldgen({
    features: [feature], rules: [brokenRule],
    blockIds: new Set(["tfc:ore/sample"]),
    biomeTags: new Set(["tfc_veins"]),
  });
  assert.ok(report.errors.some(message => message.includes("unknown host block tfc:rock/raw/shale")));
  assert.ok(report.errors.some(message => message.includes("unresolved feature reference tfc:missing_feature")));
});

test("worldgen audit explicitly reports unresolved biome tags and unattached definitions", () => {
  const orphan = { path: "features/orphan_feature.json", data: {
    format_version: "1.13.0",
    "minecraft:ore_feature": { description: { identifier: "tfc:orphan_feature" }, count: 2,
      replace_rules: [{ places_block: "tfc:ore/sample", may_replace: ["tfc:rock/raw/shale"] }] },
  } };
  const report = auditWorldgen({
    features: [feature, orphan], rules: [rule],
    blockIds: new Set(["tfc:ore/sample", "tfc:rock/raw/shale"]),
    biomeTags: new Set(),
  });
  assert.deepEqual(report.unresolvedBiomeTags, ["tfc_veins"]);
  assert.deepEqual(report.unattachedFeatures, ["features/orphan_feature.json"]);
  assert.ok(report.warnings.some(message => message.includes("not defined in a custom biome")));
  assert.ok(report.warnings.some(message => message.includes("no feature rule attachment")));
});

test("worldgen audit resolves nested scatter, aggregate and weighted single-block feature references", () => {
  const files = [
    { path: "features/host_feature.json", data: {
      format_version: "1.21.40",
      "minecraft:single_block_feature": {
        description: { identifier: "tfc:host_feature" },
        places_block: [{ block: "tfc:ore/poor", weight: 3 }, { block: "tfc:ore/rich", weight: 1 }],
        may_replace: ["tfc:rock/raw/granite"],
      },
    } },
    { path: "features/aggregate_feature.json", data: {
      format_version: "1.13.0",
      "minecraft:aggregate_feature": {
        description: { identifier: "tfc:aggregate_feature" },
        features: ["tfc:host_feature"],
      },
    } },
    { path: "features/scatter_feature.json", data: {
      format_version: "1.13.0",
      "minecraft:scatter_feature": {
        description: { identifier: "tfc:scatter_feature" },
        places_feature: "tfc:aggregate_feature",
        distribution: { iterations: 4, x: { distribution: "uniform", extent: [-2, 2] },
          y: { distribution: "uniform", extent: [-1, 1] }, z: { distribution: "uniform", extent: [-2, 2] } },
      },
    } },
  ];
  const report = auditWorldgen({ features: files, rules: [], blockIds: new Set([
    "tfc:ore/poor", "tfc:ore/rich", "tfc:rock/raw/granite",
  ]), biomeTags: new Set() });
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.unattachedFeatures, ["features/scatter_feature.json"]);
});

const validBiome = {
  path: "biomes/river.json",
  data: {
    format_version: "1.26.60",
    "minecraft:biome": {
      description: { identifier: "tfc:river" },
      components: {
        "minecraft:tags": { tags: ["tfc_veins", "tfc_river_veins"] },
        "minecraft:replace_biomes": { replacements: [{
          dimension: "minecraft:overworld", targets: ["river", "frozen_river"],
          amount: 1, noise_frequency_scale: 4,
        }] },
      },
    },
  },
};

test("worldgen audit validates custom biome identifiers, tags and replacement rules", () => {
  const report = auditWorldgen({
    features: [feature], rules: [rule],
    blockIds: new Set(["tfc:ore/sample", "tfc:rock/raw/shale"]),
    biomeTags: new Set(["tfc_veins"]),
    biomes: [validBiome],
  });
  assert.deepEqual(report.errors, []);
  assert.equal(report.biomeCount, 1);
  assert.deepEqual(report.unresolvedBiomeTags, []);
});

test("worldgen audit rejects malformed biome replacement targets and probabilities", () => {
  const broken = structuredClone(validBiome);
  const replacement = broken.data["minecraft:biome"].components["minecraft:replace_biomes"].replacements[0];
  replacement.targets = ["minecraft:river"];
  replacement.amount = 0;
  const report = auditWorldgen({
    features: [feature], rules: [rule],
    blockIds: new Set(["tfc:ore/sample", "tfc:rock/raw/shale"]),
    biomeTags: new Set(["tfc_veins"]),
    biomes: [broken],
  });
  assert.ok(report.errors.some(message => message.includes("unnamespaced targets")));
  assert.ok(report.errors.some(message => message.includes("amount must be in")));
});
