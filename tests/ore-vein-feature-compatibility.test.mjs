import test from "node:test";
import assert from "node:assert/strict";
import { buildOreVeinFeatureCompatibilityReport, classifyOreVeinFeatureCompatibility } from "../packs/behavior_pack/scripts/core/ore-vein-feature-compatibility.mjs";

test("compatibility report covers every official 1.21.x vein profile without claiming exact parity", () => {
  const report = buildOreVeinFeatureCompatibilityReport();
  assert.equal(report.sourceVersion, "1.21.x");
  assert.equal(report.total, 52);
  assert.equal(report.entries.length, 52);
  assert.equal(report.exactParityCount, 0);
  assert.equal(report.generationConnected, false);
  assert.equal(report.counts.approximation_only, 19);
  assert.equal(report.counts.unsupported_exact_shape, 5);
  assert.equal(report.counts.requires_weighted_replacement_strategy, 27);
  assert.equal(report.counts.requires_indicator_or_special_generation, 1);
});

test("TFC pipe veins are not incorrectly mapped to native blob ore features", () => {
  const result = classifyOreVeinFeatureCompatibility("diamond");
  assert.equal(result.sourceType, "pipe");
  assert.equal(result.nativeFeature, null);
  assert.equal(result.status, "unsupported_exact_shape");
});

test("weighted output profiles and indicator-only deposits are withheld from simple ore features", () => {
  assert.equal(classifyOreVeinFeatureCompatibility("normal_native_gold").status, "requires_weighted_replacement_strategy");
  assert.equal(classifyOreVeinFeatureCompatibility("kaolin_disc").status, "requires_indicator_or_special_generation");
});

test("single-output disc and cluster profiles are marked approximation-only", () => {
  assert.equal(classifyOreVeinFeatureCompatibility("amethyst").nativeFeature, "minecraft:ore_feature");
  assert.equal(classifyOreVeinFeatureCompatibility("amethyst").status, "approximation_only");
  assert.equal(classifyOreVeinFeatureCompatibility("cryolite").status, "approximation_only");
});
