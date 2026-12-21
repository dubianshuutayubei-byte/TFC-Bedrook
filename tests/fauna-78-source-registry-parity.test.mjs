import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../packs/behavior_pack/data/", import.meta.url);
const read = (name) => JSON.parse(readFileSync(new URL(name, root), "utf8"));
const roster = read("fauna-roster.json");
const coverage = read("fauna-runtime-coverage.json");
const habitats = read("official-fauna-habitat-1.21x.json");
const spawns = read("official-fauna-spawn-profiles.json");
const ids = roster.species.map((entry) => entry.id);
const unique = (values) => [...new Set(values)].sort();
const climateKeys = [
  "minTemperatureC", "maxTemperatureC", "minGroundwater",
  "maxGroundwater", "minRainfall", "maxRainfall", "distanceBelowSeaLevel",
  "maxBrightness", "minForest", "maxForest", "months", "fuzzy"
];

test("official fauna roster has 78 unique species IDs", () => {
  assert.equal(ids.length, 78);
  assert.equal(unique(ids).length, ids.length);
});

test("runtime coverage tracks every official roster species exactly once", () => {
  assert.equal(coverage.officialSourceVersion, "TerraFirmaCraft 1.21.1-4.2.16");
  assert.equal(coverage.officialJavaSpeciesCount, ids.length);
  assert.equal(coverage.runtimeTrackedCount, ids.length);
  assert.deepEqual(unique(coverage.runtimeTrackedSpecies), unique(ids));
  assert.deepEqual(coverage.missingOfficialSpecies, []);
  assert.equal(coverage.entityDefinitionsComplete, true);
  assert.equal(coverage.implementedEntityCount, ids.length);
});

test("official habitat profiles cover all 78 roster species without duplicate IDs", () => {
  const habitatIds = habitats.species.map((entry) => entry.id);
  assert.equal(habitats.count, ids.length);
  assert.equal(habitatIds.length, ids.length);
  assert.equal(unique(habitatIds).length, habitatIds.length);
  assert.deepEqual(unique(habitatIds), unique(ids));
  for (const profile of habitats.species) {
    assert.equal(typeof profile.sourceExpression, "string", profile.id);
    for (const key of climateKeys) {
      if (profile[key] !== undefined && typeof profile[key] === "number") {
        assert.ok(Number.isFinite(profile[key]), profile.id + "." + key);
      }
    }
  }
});

test("official spawn placement covers all 78 species and uses only supported placement values", () => {
  const spawnIds = spawns.species.map((entry) => entry.id);
  assert.equal(spawns.total, ids.length);
  assert.equal(spawnIds.length, ids.length);
  assert.equal(unique(spawnIds).length, spawnIds.length);
  assert.deepEqual(unique(spawnIds), unique(ids));
  for (const profile of spawns.species) {
    assert.ok(["in_water", "on_ground", "no_restrictions"].includes(profile.placement), profile.id);
  }
  assert.equal(coverage.officialSpawnPlacementCount, ids.length);
  assert.equal(coverage.officialHabitatProfileCount, ids.length);
});

test("species without verified climate constraints remain placement-only rather than receiving invented limits", () => {
  const constrained = spawns.species.filter((profile) =>
    climateKeys.some((key) => profile[key] !== undefined)
  );
  const placementOnly = spawns.species.filter((profile) =>
    climateKeys.every((key) => profile[key] === undefined)
  );
  assert.equal(constrained.length, 63);
  assert.equal(placementOnly.length, 15);
  assert.equal(coverage.officialClimateProfileCount, 63);
  assert.equal(coverage.legacyClimateJsonProfileCount, 63);
});
