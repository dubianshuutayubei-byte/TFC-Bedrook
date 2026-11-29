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
