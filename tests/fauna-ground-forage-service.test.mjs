import test from "node:test";
import assert from "node:assert/strict";
import {
  getFaunaGroundForageProfile,
  getFaunaGroundForageSpecies
} from "../packs/behavior_pack/scripts/core/fauna-ground-forage-service.mjs";

test("ground-foraging bird profiles are data-driven and cover the configured flock-feeding group", () => {
  const species = getFaunaGroundForageSpecies();
  assert.ok(species.length >= 5);
  for (const id of species) {
    const profile = getFaunaGroundForageProfile(id);
    assert.ok(profile, id);
    assert.ok(Object.isFrozen(profile), id + " profile must be immutable");
    assert.ok(Object.isFrozen(profile.blocks), id + " block list must be immutable");
    assert.ok(profile.blocks.length > 0, id + " needs a forage block");
    assert.ok(profile.cooldownTicks >= 1200, id + " forage must be throttled");
    assert.ok(profile.hungerReduction > 0 && profile.hungerReduction <= 15, id + " hunger gain must remain bounded");
  }
});

test("ground forage is not assigned to fish or unrelated species", () => {
  for (const id of ["salmon", "bluegill", "cod", "orca", "lion", "wolf"]) {
    assert.equal(getFaunaGroundForageProfile(id), null, id);
  }
});

test("ground forage lookup does not expose the mutable profile registry", () => {
  const profile = getFaunaGroundForageProfile("chicken");
  assert.ok(profile);
  assert.equal(Object.isFrozen(profile.blocks), true);
  assert.deepEqual(getFaunaGroundForageProfile("unknown_species"), null);
});
