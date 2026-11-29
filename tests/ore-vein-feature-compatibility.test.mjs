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
  assert.equal(report.counts.approximation_only + report.counts.unsupported_exact_shape, 52);
});

test("TFC pipe veins are not incorrectly mapped to native blob ore features", () => {
  const result = classifyOreVeinFeatureCompatibility("diamond");
  assert.equal(result.sourceType, "pipe");
  assert.equal(result.nativeFeature, null);
  assert.equal(result.status, "unsupported_exact_shape");
  assert.equal(result.exactParity, false);
});

test("disc and cluster veins are marked approximation-only", () => {
  const report = buildOreVeinFeatureCompatibilityReport();
  const disc = report.entries.find(entry => entry.sourceType === "disc");
  const cluster = report.entries.find(entry => entry.sourceType === "cluster");
  assert.equal(disc.status, "approximation_only");
  assert.equal(cluster.status, "approximation_only");
  assert.equal(disc.nativeFeature, "minecraft:ore_feature");
  assert.equal(cluster.nativeFeature, "minecraft:ore_feature");
});
