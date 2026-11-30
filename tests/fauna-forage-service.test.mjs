import test from "node:test";
import assert from "node:assert/strict";
import { getFaunaForageBlocks } from "../packs/behavior_pack/scripts/core/fauna-forage-service.mjs";

test("grass-block grazers also forage short and tall grass through one shared profile rule", () => {
  for (const species of ["deer", "cow", "sheep", "goat", "horse", "donkey", "mule", "gazelle", "moose", "wildebeest", "musk_ox", "yak", "dromedary_camel", "bactrian_camel"]) {
    const blocks = getFaunaForageBlocks(["minecraft:grass_block"]);
    assert.deepEqual(blocks, ["minecraft:grass_block", "minecraft:short_grass", "minecraft:tall_grass"], species);
  }
});

test("forage expansion preserves explicit block diets, removes duplicates, and does not affect non-grazers", () => {
  assert.deepEqual(getFaunaForageBlocks(["minecraft:grass_block", "minecraft:short_grass", "minecraft:grass_block"]), ["minecraft:grass_block", "minecraft:short_grass", "minecraft:tall_grass"]);
  assert.deepEqual(getFaunaForageBlocks(["minecraft:seagrass"]), ["minecraft:seagrass"]);
  assert.deepEqual(getFaunaForageBlocks([]), []);
  assert.deepEqual(getFaunaForageBlocks(null), []);
});

test("forage lookup returns a fresh list and does not mutate profile input", () => {
  const source = ["minecraft:grass_block"];
  const first = getFaunaForageBlocks(source);
  first.push("tfc:invalid");
  assert.deepEqual(source, ["minecraft:grass_block"]);
  assert.deepEqual(getFaunaForageBlocks(source), ["minecraft:grass_block", "minecraft:short_grass", "minecraft:tall_grass"]);
});
