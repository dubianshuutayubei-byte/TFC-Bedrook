import test from "node:test";
import assert from "node:assert/strict";
import { createRegionalOreVeinPlan } from "../packs/behavior_pack/scripts/core/region-ore-vein-service.mjs";

const environment = {
  geology: {
    layers: [
      { minDepth: 0, maxDepth: 63, rock: "shale" },
      { minDepth: 64, maxDepth: 127, rock: "slate" },
    ],
  },
};

const bounds = { minX: -8, maxX: 7, minY: -3, maxY: 3, minZ: -8, maxZ: 7 };
const origin = { x: 0, y: 42, z: 0 };

test("regional ore planning filters veins by source Y, placement group and actual host strata", () => {
  const result = createRegionalOreVeinPlan(environment, {
    sourceY: -20, surfaceY: 64, origin, placementGroup: "veins", bounds, seed: 17,
    veinIds: ["bituminous_coal", "diamond", "amethyst"],
  });
  assert.equal(result.sourceVersion, "1.21.x");
  assert.ok(result.plans.some(plan => plan.veinId === "bituminous_coal"));
  assert.ok(result.plans.every(plan => plan.veinId === "bituminous_coal"));
  for (const plan of result.plans) {
    assert.equal(plan.rarityMeaning, "source_feature_placement_parameter_not_probability");
    assert.ok(plan.replacements.length > 0);
    assert.ok(plan.replacements.every(entry => entry.hostRock === "shale"));
    assert.ok(plan.replacements.every(entry => entry.hostBlock === "tfc:rock/raw/shale"));
    assert.ok(plan.replacements.every(entry => entry.outputBlock === "tfc:bituminous_coal"));
    assert.ok(plan.replacements.every(entry => Number.isFinite(entry.placementChance) && entry.placementChance > 0 && entry.placementChance <= 1));
  }
});

test("regional ore plans are deterministic for the same region, bounds and seed", () => {
  const options = { sourceY: -20, surfaceY: 64, origin: { x: 0, y: 42, z: 0 }, bounds, seed: 902, veinIds: ["bituminous_coal"] };
  assert.deepEqual(
    createRegionalOreVeinPlan(environment, options),
    createRegionalOreVeinPlan(environment, options),
  );
});

test("regional ore plans use world origin in deterministic placement seeding", () => {
  const base = { sourceY: -20, surfaceY: 64, placementGroup: "veins", bounds, seed: 902, veinIds: ["bituminous_coal"] };
  const first = createRegionalOreVeinPlan(environment, { ...base, origin: { x: 0, y: 42, z: 0 } });
  const shifted = createRegionalOreVeinPlan(environment, { ...base, origin: { x: 160, y: 42, z: 0 } });
  assert.notDeepEqual(first, shifted);
});

test("regional ore planning requires explicit Java source Y and Bedrock surface Y", () => {
  assert.throws(() => createRegionalOreVeinPlan(environment, { surfaceY: 64, bounds }), /sourceY must be finite/);
  assert.throws(() => createRegionalOreVeinPlan(environment, { sourceY: -20, origin, bounds }), /surfaceY must be finite/);
});

test("regional ore planning rejects excessive candidate volumes", () => {
  assert.throws(() => createRegionalOreVeinPlan(environment, {
    sourceY: -20, surfaceY: 64, origin,
    bounds: { minX: 0, maxX: 20, minY: 0, maxY: 20, minZ: 0, maxZ: 20 },
  }), /volume must be between 1 and 4096/);
});

test("regional ore planning rejects inverted bounds on every axis", () => {
  for (const invalidBounds of [
    { minX: 1, maxX: 0, minY: 0, maxY: 1, minZ: 0, maxZ: 1 },
    { minX: 0, maxX: 1, minY: 1, maxY: 0, minZ: 0, maxZ: 1 },
    { minX: 0, maxX: 1, minY: 0, maxY: 1, minZ: 1, maxZ: 0 },
    { minX: 1, maxX: 0, minY: 1, maxY: 0, minZ: 0, maxZ: 1 },
  ]) {
    assert.throws(() => createRegionalOreVeinPlan(environment, {
      sourceY: -20, surfaceY: 64, origin, bounds: invalidBounds,
    }), /minimum must not exceed maximum/);
  }
});

test("regional ore planning rejects invalid seed and vein ID collection", () => {
  assert.throws(() => createRegionalOreVeinPlan(environment, {
    sourceY: -20, surfaceY: 64, origin, bounds, seed: Number.NaN,
  }), /seed must be finite/);
  assert.throws(() => createRegionalOreVeinPlan(environment, {
    sourceY: -20, surfaceY: 64, origin, bounds, veinIds: "bituminous_coal",
  }), /veinIds must be an array or null/);
});
