import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  normalizeTfcForestType, getTfcForestTypeProfile, getTfcForestDensity,
  isTfcFullForestType, matchesTfcForestTypeFilter
} from "../packs/behavior_pack/scripts/core/tfc-forest-type-service.mjs";

test("all 29 official forest type identifiers resolve to their source density", () => {
  const expected = {
    grassland: 0, clearing: 0, shrubland: 0, sparse: 0,
    savanna_monoculture: 1, savanna_diverse: 1, savanna_alternate: 1,
    savanna_shrub_monoculture: 1, savanna_shrub_diverse: 1, savanna_shrub_alternate: 1,
    primary_monoculture: 3, primary_diverse: 4, primary_alternate: 4,
    secondary_monoculture: 3, secondary_monoculture_tall: 3, secondary_diverse: 3,
    secondary_bamboo: 3, secondary_diverse_tall: 3, secondary_dense: 4,
    secondary_dense_tall: 4, secondary_alternate: 3,
    edge_monoculture: 2, edge_diverse: 2, edge_alternate: 2, edge_bamboo: 2,
    dead_monoculture: 2, dead_diverse: 2, dead_alternate: 3, dead_bamboo: 3
  };
  assert.equal(Object.keys(expected).length, 29);
  const source = JSON.parse(fs.readFileSync(new URL("../packs/behavior_pack/data/official-forest-type-density-1.21x.json", import.meta.url), "utf8"));
  assert.equal(source.count, 29);
  assert.deepEqual(Object.fromEntries(source.types.map(({ id, density }) => [id, density])), expected);
  for (const [id, density] of Object.entries(expected)) {
    assert.equal(getTfcForestDensity(id), density, id);
    assert.equal(getTfcForestTypeProfile(id).id, id);
  }
});

test("only primary and secondary subtypes count as full forest in edge-layer logic", () => {
  for (const id of ["primary_monoculture", "primary_diverse", "secondary_monoculture", "secondary_dense", "secondary_bamboo"]) {
    assert.equal(isTfcFullForestType(id), true, id);
  }
  for (const id of ["grassland", "sparse", "savanna_diverse", "edge_diverse", "dead_monoculture", "dead_alternate"]) {
    assert.equal(isTfcFullForestType(id), false, id);
  }
});

test("identifiers normalize case and surrounding whitespace but reject guesses", () => {
  assert.equal(normalizeTfcForestType(" PRIMARY_DIVERSE "), "primary_diverse");
  assert.equal(normalizeTfcForestType("minecraft:forest"), null);
  assert.equal(normalizeTfcForestType("forest"), null);
  assert.equal(getTfcForestDensity("forest"), null);
  assert.equal(getTfcForestTypeProfile(null), null);
});

test("empty filters accept all, exact filters require an explicit known forest type", () => {
  assert.equal(matchesTfcForestTypeFilter("grassland", []), true);
  assert.equal(matchesTfcForestTypeFilter("primary_diverse", ["primary_diverse"]), true);
  assert.equal(matchesTfcForestTypeFilter("secondary_dense", ["primary_diverse"]), false);
  assert.equal(matchesTfcForestTypeFilter("forest", ["primary_diverse"]), null);
  assert.equal(matchesTfcForestTypeFilter("primary_diverse", ["unknown_type"]), null);
});
