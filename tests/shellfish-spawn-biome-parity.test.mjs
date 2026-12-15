import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const readRule = (species) => JSON.parse(readFileSync(join(root, "packs/behavior_pack/spawn_rules", species + ".json"), "utf8"))["minecraft:spawn_rules"];

const biomeTags = (species) => {
  const condition = readRule(species).conditions[0];
  return condition["minecraft:biome_filter"].any_of.map(entry => entry.value).sort();
};

test("ocean shellfish do not spawn in rivers", () => {
  for (const species of ["lobster", "isopod", "horseshoe_crab"]) {
    assert.deepEqual(biomeTags(species), ["ocean"], species);
    assert.ok(readRule(species).conditions[0]["minecraft:spawns_underwater"]);
  }
});

test("crayfish stay on the verified river tag until a custom lake biome exists", () => {
  assert.deepEqual(biomeTags("crayfish"), ["river"]);
  assert.ok(readRule("crayfish").conditions[0]["minecraft:spawns_underwater"]);
});

test("all four shellfish retain water-animal population control", () => {
  for (const species of ["lobster", "isopod", "horseshoe_crab", "crayfish"]) {
    assert.equal(readRule(species).description.population_control, "water_animal", species);
  }
});
