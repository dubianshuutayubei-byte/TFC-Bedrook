import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getFaunaDietItems, getFaunaDietSpecies } from "../packs/behavior_pack/scripts/core/fauna-diet-service.mjs";
import { getFaunaPrey, getFaunaPredators, isFaunaPredatorOf, isFaunaThreatenedBy } from "../packs/behavior_pack/scripts/core/fauna-ecology-service.mjs";
import { FAUNA_SOCIAL_SPECIES } from "../packs/behavior_pack/scripts/core/fauna-social-service.mjs";
import { getFaunaGroundForageSpecies } from "../packs/behavior_pack/scripts/core/fauna-ground-forage-service.mjs";

const roster = JSON.parse(readFileSync(new URL("../packs/behavior_pack/data/fauna-roster.json", import.meta.url), "utf8"));
const officialSpecies = new Set(roster.species.map((entry) => entry.id));
const unique = (values) => [...new Set(values)];

test("predator-prey profiles reference only registered official TFC prey species", () => {
  const predatorIds = [
    "leopard_seal", "cougar", "black_bear", "grizzly_bear", "direwolf",
    "wolf", "fox", "polar_bear", "hyena", "lion", "panther", "tiger",
    "sabertooth", "crocodile", "ocelot", "orca"
  ];
  for (const predator of predatorIds) {
    const prey = getFaunaPrey(predator);
    assert.ok(prey.length > 0, predator + " must have an explicit prey profile");
    assert.equal(unique(prey).length, prey.length, predator + " has duplicate prey entries");
    for (const species of prey) {
      assert.ok(officialSpecies.has(species), predator + " references unknown TFC prey species " + species);
      assert.equal(isFaunaPredatorOf(predator, species), true);
      assert.equal(isFaunaThreatenedBy(species, predator), true);
      assert.ok(getFaunaPredators(species).includes(predator));
    }
  }
});

test("diet, social-cohesion, and ground-forage profiles reference registered fauna", () => {
  const dietSpecies = getFaunaDietSpecies();
  const socialSpecies = FAUNA_SOCIAL_SPECIES;
  const forageSpecies = getFaunaGroundForageSpecies();
  for (const [label, values] of [["diet", dietSpecies], ["social", socialSpecies], ["ground forage", forageSpecies]]) {
    assert.equal(unique(values).length, values.length, label + " profile contains duplicate species");
    for (const species of values) assert.ok(officialSpecies.has(species), label + " references unknown species " + species);
  }
  for (const species of dietSpecies) {
    const items = getFaunaDietItems(species);
    assert.ok(items.length > 0, species + " diet must not be empty");
    assert.equal(unique(items).length, items.length, species + " diet contains duplicate item IDs");
  }
});

test("unknown species do not inherit unrelated diet or predator relationships", () => {
  assert.deepEqual(getFaunaDietItems("not_a_real_species"), []);
  assert.deepEqual(getFaunaPrey("not_a_real_species"), []);
  assert.deepEqual(getFaunaPredators("not_a_real_species"), []);
});
