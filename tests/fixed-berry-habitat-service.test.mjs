import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { evaluateFixedBerryWorldgenHabitat, evaluateFixedBerryWorldgenHabitatFromForestType } from "../packs/behavior_pack/scripts/core/fixed-berry-habitat-service.mjs";

const reference = JSON.parse(fs.readFileSync(new URL("../packs/behavior_pack/data/wild-fixed-berry-worldgen-reference.json", import.meta.url), "utf8"));

test("fixed berry habitat accepts inclusive official temperature, groundwater, and forest boundaries", () => {
  for (const [species, profile] of Object.entries(reference.entries)) {
    for (const temperatureC of [profile.minTemperatureC, profile.maxTemperatureC]) {
      for (const averageGroundwater of [profile.minGroundwater, profile.maxGroundwater]) {
        for (const forestDensity of [profile.minForest, profile.maxForest]) {
          assert.equal(
            evaluateFixedBerryWorldgenHabitat(profile, { temperatureC, averageGroundwater, forestDensity }).status,
            "suitable",
            species
          );
        }
      }
    }
  }
});

test("fixed berry habitat rejects each known out-of-range environmental value", () => {
  for (const [species, profile] of Object.entries(reference.entries)) {
    assert.equal(evaluateFixedBerryWorldgenHabitat(profile, {
      temperatureC: profile.minTemperatureC - 0.01,
      averageGroundwater: profile.minGroundwater,
      forestDensity: profile.minForest
    }).status, "unsuitable", species + " cold boundary");
    assert.equal(evaluateFixedBerryWorldgenHabitat(profile, {
      temperatureC: profile.maxTemperatureC + 0.01,
      averageGroundwater: profile.minGroundwater,
      forestDensity: profile.minForest
    }).status, "unsuitable", species + " hot boundary");
    assert.equal(evaluateFixedBerryWorldgenHabitat(profile, {
      temperatureC: profile.minTemperatureC,
      averageGroundwater: profile.minGroundwater - 0.01,
      forestDensity: profile.minForest
    }).status, "unsuitable", species + " low groundwater");
    assert.equal(evaluateFixedBerryWorldgenHabitat(profile, {
      temperatureC: profile.minTemperatureC,
      averageGroundwater: profile.maxGroundwater + 0.01,
      forestDensity: profile.minForest
    }).status, "unsuitable", species + " high groundwater");
    assert.equal(evaluateFixedBerryWorldgenHabitat(profile, {
      temperatureC: profile.minTemperatureC,
      averageGroundwater: profile.minGroundwater,
      forestDensity: profile.minForest - 0.01
    }).status, "unsuitable", species + " low forest");
    assert.equal(evaluateFixedBerryWorldgenHabitat(profile, {
      temperatureC: profile.minTemperatureC,
      averageGroundwater: profile.minGroundwater,
      forestDensity: profile.maxForest + 0.01
    }).status, "unsuitable", species + " high forest");
  }
});

test("missing or non-finite environmental data stays unknown instead of passing", () => {
  const profile = reference.entries.strawberry;
  assert.deepEqual(evaluateFixedBerryWorldgenHabitat(profile, {}), {
    status: "unknown",
    reasons: [],
    unknown: ["temperatureC", "averageGroundwater", "forestDensity"]
  });
  assert.equal(evaluateFixedBerryWorldgenHabitat(profile, {
    temperatureC: 10,
    averageGroundwater: NaN,
    forestDensity: 3
  }).status, "unknown");
});

test("a known failing condition remains unsuitable even when other inputs are unknown", () => {
  const profile = reference.entries.strawberry;
  assert.deepEqual(evaluateFixedBerryWorldgenHabitat(profile, {
    temperatureC: profile.maxTemperatureC + 1
  }), {
    status: "unsuitable",
    reasons: ["temperature"],
    unknown: ["averageGroundwater", "forestDensity"]
  });
});


test("fixed berries use density from an explicit official forest type, not a conflicting score", () => {
  const profile = { minTemperatureC: 0, maxTemperatureC: 20, minGroundwater: 100, maxGroundwater: 500, minForest: 0, maxForest: 0 };
  assert.equal(evaluateFixedBerryWorldgenHabitatFromForestType(profile, {
    temperatureC: 10, averageGroundwater: 250, forestType: "sparse", forestDensity: 4
  }).status, "suitable");
  assert.equal(evaluateFixedBerryWorldgenHabitatFromForestType({
    ...profile, minForest: 4, maxForest: 4
  }, {
    temperatureC: 10, averageGroundwater: 250, forestType: "secondary_dense", forestDensity: 0
  }).status, "suitable");
});

test("fixed berry evaluator does not infer density from biome names or unknown forest IDs", () => {
  const result = evaluateFixedBerryWorldgenHabitatFromForestType({
    minTemperatureC: 0, maxTemperatureC: 20, minGroundwater: 100, maxGroundwater: 500, minForest: 0, maxForest: 4
  }, { temperatureC: 10, averageGroundwater: 250, forestType: "minecraft:forest", forestDensity: 2 });
  assert.equal(result.status, "unknown");
  assert.deepEqual(result.unknown, ["forestDensity"]);
});


test("malformed fixed-berry profile ranges never pass as suitable", () => {
  const base = { ...reference.entries.strawberry };
  const environment = { temperatureC: 5, averageGroundwater: 250, forestDensity: 3 };
  const profiles = [
    { ...base, minTemperatureC: 20, maxTemperatureC: 0 },
    { ...base, minGroundwater: Number.NaN },
    { ...base, maxForest: Infinity },
    { ...base, minForest: undefined }
  ];
  for (const profile of profiles) {
    assert.notEqual(evaluateFixedBerryWorldgenHabitat(profile, environment).status, "suitable");
  }
});

test("invalid profile bounds are reported separately from missing samples", () => {
  const result = evaluateFixedBerryWorldgenHabitat({
    ...reference.entries.strawberry,
    minTemperatureC: 12,
    maxTemperatureC: 2
  }, {});
  assert.deepEqual(result, {
    status: "unknown",
    reasons: [],
    unknown: ["temperatureC:invalid_profile", "averageGroundwater", "forestDensity"]
  });
});
