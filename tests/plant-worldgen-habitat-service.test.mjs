import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { evaluatePlantWorldgenHabitat, evaluatePlantWorldgenHabitatFromForestType } from "../packs/behavior_pack/scripts/core/plant-worldgen-habitat-service.mjs";

const reference = JSON.parse(fs.readFileSync(new URL("../packs/behavior_pack/data/wild-plant-worldgen-reference.json", import.meta.url), "utf8"));

test("all source profiles accept their inclusive regional boundaries", () => {
  for (const [species, profile] of Object.entries(reference.entries)) {
    const env = {
      temperatureC: profile.minTemperatureC,
      averageGroundwater: profile.minGroundwater,
      forestDensity: profile.minForest ?? profile.maxForest
    };
    assert.equal(evaluatePlantWorldgenHabitat(profile, env).status, "suitable", species);
    const upper = {
      temperatureC: profile.maxTemperatureC,
      averageGroundwater: profile.maxGroundwater,
      forestDensity: profile.maxForest
    };
    assert.equal(evaluatePlantWorldgenHabitat(profile, upper).status, "suitable", species);
  }
});

test("all source profiles reject values just outside each defined bound", () => {
  for (const [species, profile] of Object.entries(reference.entries)) {
    const base = {
      temperatureC: profile.minTemperatureC,
      averageGroundwater: profile.minGroundwater,
      forestDensity: profile.minForest ?? profile.maxForest
    };
    assert.equal(evaluatePlantWorldgenHabitat(profile, {
      ...base, temperatureC: profile.minTemperatureC - 0.01
    }).status, "unsuitable", species + " cold");
    assert.equal(evaluatePlantWorldgenHabitat(profile, {
      ...base, temperatureC: profile.maxTemperatureC + 0.01
    }).status, "unsuitable", species + " hot");
    assert.equal(evaluatePlantWorldgenHabitat(profile, {
      ...base, averageGroundwater: profile.minGroundwater - 0.01
    }).status, "unsuitable", species + " groundwater low");
    assert.equal(evaluatePlantWorldgenHabitat(profile, {
      ...base, averageGroundwater: profile.maxGroundwater + 0.01
    }).status, "unsuitable", species + " groundwater high");
    if (profile.minForest !== undefined) {
      assert.equal(evaluatePlantWorldgenHabitat(profile, {
        ...base, forestDensity: profile.minForest - 0.01
      }).status, "unsuitable", species + " forest low");
    }
    assert.equal(evaluatePlantWorldgenHabitat(profile, {
      ...base, forestDensity: profile.maxForest + 0.01
    }).status, "unsuitable", species + " forest high");
  }
});

test("missing environmental samples remain unknown; no biome or soil fallback is guessed", () => {
  for (const profile of Object.values(reference.entries)) {
    assert.equal(evaluatePlantWorldgenHabitat(profile, {}).status, "unknown");
  }
});

test("profiles without a minimum forest bound accept lower forest scores", () => {
  const profile = reference.entries.cherry;
  assert.equal(profile.minForest, undefined);
  assert.equal(evaluatePlantWorldgenHabitat(profile, {
    temperatureC: 5, averageGroundwater: 200, forestDensity: 0
  }).status, "suitable");
});

test("declared forest type filters match the official exact-name predicate", () => {
  const profile = {
    minTemperatureC: -5, maxTemperatureC: 20,
    minGroundwater: 100, maxGroundwater: 500,
    minForest: 0, maxForest: 4,
    forestTypes: ["primary_diverse", "secondary_dense"]
  };
  const base = { temperatureC: 5, averageGroundwater: 250, forestDensity: 2 };
  assert.equal(evaluatePlantWorldgenHabitat(profile, {
    ...base, forestType: "primary_diverse"
  }).status, "suitable");
  assert.equal(evaluatePlantWorldgenHabitat(profile, {
    ...base, forestType: "secondary_dense"
  }).status, "suitable");
  assert.deepEqual(evaluatePlantWorldgenHabitat(profile, {
    ...base, forestType: "grassland"
  }).reasons, ["forestType"]);
});

test("a required forest type without a sample stays unknown", () => {
  const result = evaluatePlantWorldgenHabitat({
    minForest: 0, maxForest: 4, forestTypes: ["primary_diverse"]
  }, { forestDensity: 2 });
  assert.equal(result.status, "unknown");
  assert.deepEqual(result.unknown, ["forestType"]);
});

test("empty forest type filters mean all forest types are accepted", () => {
  assert.equal(evaluatePlantWorldgenHabitat({
    minForest: 0, maxForest: 4, forestTypes: []
  }, { forestDensity: 2 }).status, "suitable");
});

test("invalid or reversed profile ranges remain unknown", () => {
  assert.equal(evaluatePlantWorldgenHabitat({
    minTemperatureC: 10, maxTemperatureC: 0,
    minGroundwater: 1, maxGroundwater: 5,
    minForest: 0, maxForest: 3
  }, { temperatureC: 5, averageGroundwater: 2, forestDensity: 1 }).status, "unknown");
});


test("explicit official forest type supplies its source density to the habitat evaluator", () => {
  const profile = {
    minTemperatureC: 0, maxTemperatureC: 20,
    minGroundwater: 100, maxGroundwater: 500,
    minForest: 0, maxForest: 0
  };
  const base = { temperatureC: 10, averageGroundwater: 250 };
  assert.equal(evaluatePlantWorldgenHabitatFromForestType(profile, {
    ...base, forestType: "sparse", forestDensity: 4
  }).status, "suitable");
  assert.equal(evaluatePlantWorldgenHabitatFromForestType({
    ...profile, minForest: 4, maxForest: 4
  }, { ...base, forestType: "secondary_dense" }).status, "suitable");
});

test("unknown forest type never borrows a caller-supplied density", () => {
  const result = evaluatePlantWorldgenHabitatFromForestType({
    minForest: 0, maxForest: 4
  }, { forestType: "minecraft:forest", forestDensity: 3 });
  assert.equal(result.status, "unknown");
  assert.deepEqual(result.unknown, ["forestDensity"]);
});


test("forest type filters normalize official IDs consistently", () => {
  const profile = { forestTypes: ["primary_diverse", "secondary_dense"] };
  const env = { forestDensity: 4 };
  assert.equal(evaluatePlantWorldgenHabitat(profile, {
    ...env, forestType: "  PRIMARY_DIVERSE "
  }).status, "suitable");
  assert.equal(evaluatePlantWorldgenHabitat(profile, {
    ...env, forestType: "minecraft:primary_diverse"
  }).status, "unknown");
  assert.equal(evaluatePlantWorldgenHabitat(profile, {
    ...env, forestType: "not_an_official_forest"
  }).status, "unknown");
});

test("invalid forest type filter entries remain unknown", () => {
  const result = evaluatePlantWorldgenHabitat({
    minForest: 0, maxForest: 4, forestTypes: ["primary_diverse", "not_real"]
  }, { forestDensity: 3, forestType: "primary_diverse" });
  assert.equal(result.status, "unknown");
  assert.deepEqual(result.unknown, ["forestType"]);
});
