import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FAUNA_ECOLOGY,
  getFaunaPrey,
  getFaunaPredators,
  isFaunaPredatorOf,
  isFaunaThreatenedBy,
  normalizeFaunaSpeciesId,
  getFaunaEscapeImpulse,
  getNearestFaunaCandidate
} from "../packs/behavior_pack/scripts/core/fauna-ecology-service.mjs";

const roster = JSON.parse(readFileSync(new URL("../packs/behavior_pack/data/fauna-roster.json", import.meta.url), "utf8"));
const speciesIds = new Set(roster.species.map((entry) => typeof entry === "string" ? entry : entry.id));

test("predator and prey profiles only reference official TFC species", () => {
  for (const [predator, profile] of Object.entries(FAUNA_ECOLOGY)) {
    assert.ok(speciesIds.has(predator), `Unknown predator species: ${predator}`);
    assert.ok(Array.isArray(profile.prey), `Missing prey list for ${predator}`);
    assert.equal(new Set(profile.prey).size, profile.prey.length, `Duplicate prey in ${predator}`);
    for (const prey of profile.prey) {
      assert.ok(speciesIds.has(prey), `Unknown prey species ${prey} in ${predator}`);
      assert.notEqual(prey, predator, `${predator} cannot prey on itself`);
    }
  }
});

test("predator queries and reverse threat queries agree", () => {
  for (const [predator, profile] of Object.entries(FAUNA_ECOLOGY)) {
    for (const prey of profile.prey) {
      assert.equal(isFaunaPredatorOf(predator, prey), true);
      assert.equal(isFaunaThreatenedBy(prey, predator), true);
      assert.ok(getFaunaPredators(prey).includes(predator));
      assert.ok(getFaunaPrey(predator).includes(prey));
    }
  }
});

test("unknown species safely return no predator-prey relationships", () => {
  assert.deepEqual(getFaunaPrey("not_a_tfc_species"), []);
  assert.deepEqual(getFaunaPredators("not_a_tfc_species"), []);
  assert.equal(isFaunaPredatorOf("not_a_tfc_species", "deer"), false);
  assert.equal(isFaunaThreatenedBy("deer", "not_a_tfc_species"), false);
});

test("every predator and prey species resolves to an actual runtime entity profile", async () => {
  const { readFileSync } = await import("node:fs");
  const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  const profileBlock = runtime.match(/const ANIMAL_PROFILES\s*=\s*\{([\s\S]*?)\n\};/);
  assert.ok(profileBlock, "ANIMAL_PROFILES runtime table must exist");
  const runtimeSpecies = new Set(
    profileBlock[1].split("\n").map((line) => line.match(/speciesId"?\s*:\s*"([^"]+)"/)?.[1]).filter(Boolean)
  );
  for (const [predator, profile] of Object.entries(FAUNA_ECOLOGY)) {
    assert.ok(runtimeSpecies.has(predator), `Predator ${predator} must resolve to a runtime entity`);
    for (const prey of profile.prey) {
      assert.ok(runtimeSpecies.has(prey), `Prey ${prey} from ${predator} must resolve to a runtime entity`);
    }
  }
});

test("runtime predator-prey lookup normalizes vanilla Bedrock entity IDs", () => {
  const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  const start = runtime.indexOf("function runFaunaPredatorPreyInteraction");
  const end = runtime.indexOf("\nfunction animalTick", start);
  assert.ok(start >= 0 && end > start);
  const implementation = runtime.slice(start, end);
  assert.match(implementation, /normalizeFaunaSpeciesId\(entity\.typeId,profile\.speciesId\)/);
  assert.match(implementation, /normalizeFaunaSpeciesId\(candidate\.typeId,candidateProfile\?\.speciesId\)/);
});

test("runtime predation uses bounded local targeting and real entity interactions", async () => {
  const { readFileSync } = await import("node:fs");
  const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  const start = runtime.indexOf("function runFaunaPredatorPreyInteraction");
  const end = runtime.indexOf("\nfunction animalTick", start);
  assert.ok(start >= 0 && end > start, "predator-prey runtime interaction must be present");
  const implementation = runtime.slice(start, end);
  assert.match(implementation, /getFaunaPrey\(species\)/);
  assert.match(implementation, /getFaunaPredators\(species\)/);
  assert.match(implementation, /getEntities\(\{location:entity\.location,maxDistance:5\}\)/);
  assert.match(implementation, /getNearestFaunaCandidate\(entity,bySpecies\.get\(prey\)\?\?\[\],1\.8\)/);
  assert.equal((implementation.match(/dimension\.getEntities\(/g) ?? []).length, 1);
  assert.match(implementation, /target\.applyDamage\(3\)/);
  assert.match(implementation, /entity\.applyKnockback/);
  assert.match(implementation, /tfc:ecology_action_at/);
});

test("predator strikes are hunger-gated, close-range, and throttled per animal", () => {
  const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  const start = runtime.indexOf("function runFaunaPredatorPreyInteraction");
  const end = runtime.indexOf("\nfunction animalTick", start);
  assert.ok(start >= 0 && end > start, "predator-prey runtime interaction must be present");
  const implementation = runtime.slice(start, end);
  assert.match(implementation, /now-lastAction<100/, "ecology actions must be throttled for 100 ticks");
  assert.match(implementation, /state\.hunger>=40/, "predators must only strike when sufficiently hungry");
  assert.match(implementation, /getNearestFaunaCandidate\(entity,bySpecies\.get\(prey\)\?\?\[\],1\.8\)/, "predator strikes must remain close-range");
  assert.match(implementation, /hunger:Math\.max\(0,state\.hunger-18\)/, "predation must persist the hunger cost before the strike");
  assert.match(implementation, /entity\.setDynamicProperty\("tfc:ecology_action_at",now\)/, "successful predation must persist its cooldown marker");
});

test("prey flee response is bounded to the local threat radius and shares the same cooldown", () => {
  const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  const start = runtime.indexOf("function runFaunaPredatorPreyInteraction");
  const end = runtime.indexOf("\nfunction animalTick", start);
  assert.ok(start >= 0 && end > start, "predator-prey runtime interaction must be present");
  const implementation = runtime.slice(start, end);
  assert.match(implementation, /getNearestFaunaCandidate\(entity,bySpecies\.get\(predator\)\?\?\[\],5\)/, "prey must only react to predators within five blocks");
  assert.match(implementation, /entity\.applyKnockback/, "prey must have a flee response");
  assert.match(implementation, /now-lastAction<100/, "flee response must share the per-animal action throttle");
});


test("crocodile ecology includes every official custom freshwater fish prey species", () => {
  const fishCatalog = JSON.parse(readFileSync(new URL("../packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json", import.meta.url), "utf8"));
  const crocodilePrey = new Set(getFaunaPrey("crocodile"));
  for (const fish of fishCatalog.entries.filter(entry => entry.id !== "salmon")) {
    assert.ok(crocodilePrey.has(fish.id), `Crocodile ecology must include ${fish.id}`);
    assert.ok(getFaunaPredators(fish.id).includes("crocodile"), `${fish.id} must resolve crocodile as a threat`);
  }
});


test("fauna escape impulse points horizontally away from a level threat", () => {
  const impulse = getFaunaEscapeImpulse(
    { location: { x: 0, y: 10, z: 0 } },
    { location: { x: 2, y: 10, z: 0 } }
  );
  assert.deepEqual(impulse.horizontalForce, { x: -0.55, z: 0 });
  assert.equal(impulse.verticalStrength, 0.12);
});

test("fauna escape impulse moves downward from a threat directly above", () => {
  const impulse = getFaunaEscapeImpulse(
    { location: { x: 0, y: 10, z: 0 } },
    { location: { x: 0, y: 14, z: 0 } }
  );
  assert.deepEqual(impulse.horizontalForce, { x: 0, z: 0 });
  assert.equal(impulse.verticalStrength, -0.12);
});

test("fauna escape impulse moves upward from a threat directly below", () => {
  const impulse = getFaunaEscapeImpulse(
    { location: { x: 0, y: 10, z: 0 } },
    { location: { x: 0, y: 6, z: 0 } }
  );
  assert.deepEqual(impulse.horizontalForce, { x: 0, z: 0 });
  assert.equal(impulse.verticalStrength, 0.12);
});

test("fauna escape impulse safely handles missing location data", () => {
  assert.equal(getFaunaEscapeImpulse(null, { location: { x: 0, y: 0, z: 0 } }), null);
});

test("fauna ecology selects the nearest candidate in three-dimensional space", () => {
  const origin = { location: { x: 0, y: 0, z: 0 } };
  const farther = { id: "farther", location: { x: 1.5, y: 0, z: 0 } };
  const nearer = { id: "nearer", location: { x: 0, y: 0, z: 0.5 } };
  assert.equal(getNearestFaunaCandidate(origin, [farther, nearer], 1.8), nearer);
});

test("fauna nearest-candidate selection includes vertical distance and respects radius", () => {
  const origin = { location: { x: 0, y: 0, z: 0 } };
  const high = { id: "high", location: { x: 0, y: 4, z: 0 } };
  const low = { id: "low", location: { x: 0, y: 0.5, z: 0 } };
  assert.equal(getNearestFaunaCandidate(origin, [high, low], 1), low);
  assert.equal(getNearestFaunaCandidate(origin, [high], 1), null);
});

test("fauna nearest-candidate selection ignores malformed candidates", () => {
  const origin = { location: { x: 0, y: 0, z: 0 } };
  const malformed = { id: "bad", location: { x: NaN, y: 0, z: 0 } };
  const valid = { id: "valid", location: { x: 0.25, y: 0, z: 0 } };
  assert.equal(getNearestFaunaCandidate(origin, [malformed, valid], 1), valid);
  assert.equal(getNearestFaunaCandidate(origin, [valid], -1), null);
});
