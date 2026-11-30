import test from "node:test";
import assert from "node:assert/strict";
import {
  FAUNA_SOCIAL_SPECIES,
  FAUNA_FLOCK_SPECIES,
  getFaunaSocialRange,
  isFaunaSocialSpecies
} from "../packs/behavior_pack/scripts/core/fauna-social-service.mjs";

test("shared social membership lookup covers every configured species", () => {
  assert.ok(FAUNA_SOCIAL_SPECIES.length >= 20);
  for (const species of FAUNA_SOCIAL_SPECIES) {
    assert.equal(isFaunaSocialSpecies(species), true, species);
  }
  assert.equal(isFaunaSocialSpecies("unknown_species"), false);
  assert.equal(isFaunaSocialSpecies(""), false);
});

test("flocking birds share the tighter cohesion range as a single archetype", () => {
  assert.ok(FAUNA_FLOCK_SPECIES.length >= 5);
  for (const species of FAUNA_FLOCK_SPECIES) {
    assert.equal(isFaunaSocialSpecies(species), true, species);
    assert.deepEqual(getFaunaSocialRange(species), {
      minimumDistance: 2,
      maximumDistance: 8,
      impulseScale: 0.018
    });
  }
});

test("non-flocking social fauna use the wider herd cohesion range", () => {
  const herdSpecies = FAUNA_SOCIAL_SPECIES.filter(species => !FAUNA_FLOCK_SPECIES.includes(species));
  assert.ok(herdSpecies.length >= 5);
  for (const species of herdSpecies) {
    assert.deepEqual(getFaunaSocialRange(species), {
      minimumDistance: 4,
      maximumDistance: 12,
      impulseScale: 0.025
    });
  }
});
