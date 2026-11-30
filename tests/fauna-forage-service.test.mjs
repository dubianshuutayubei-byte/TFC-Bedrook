import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getFaunaForageBlocks } from "../packs/behavior_pack/scripts/core/fauna-forage-service.mjs";

const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");

test("grass-block grazers also forage short and tall grass through one shared profile rule", () => {
  const blocks = getFaunaForageBlocks(["minecraft:grass_block"]);
  assert.deepEqual(blocks, ["minecraft:grass_block", "minecraft:short_grass", "minecraft:tall_grass"]);
});

test("forage expansion preserves explicit block diets, removes duplicates, and does not affect non-grazers", () => {
  assert.deepEqual(getFaunaForageBlocks(["minecraft:grass_block", "minecraft:short_grass", "minecraft:grass_block"]), ["minecraft:grass_block", "minecraft:short_grass", "minecraft:tall_grass"]);
  assert.deepEqual(getFaunaForageBlocks(["minecraft:seagrass"]), ["minecraft:seagrass"]);
  assert.deepEqual(getFaunaForageBlocks([]), []);
  assert.deepEqual(getFaunaForageBlocks(null), []);
});

test("forage lookup caches an immutable expansion and does not mutate profile input", () => {
  const source = ["minecraft:grass_block"];
  const first = getFaunaForageBlocks(source);
  assert.ok(Object.isFrozen(first));
  assert.equal(getFaunaForageBlocks(source), first, "same profile array should reuse its cached expansion");
  assert.deepEqual(source, ["minecraft:grass_block"]);
  assert.deepEqual(first, ["minecraft:grass_block", "minecraft:short_grass", "minecraft:tall_grass"]);
});

test("all registered grass-block grazers use the shared cached forage expansion", () => {
  const start = runtime.indexOf("const ANIMAL_PROFILES={");
  const end = runtime.indexOf(String.fromCharCode(10) + "};", start);
  assert.ok(start >= 0 && end > start, "animal profiles must exist");
  const body = runtime.slice(start, end);
  for (const id of ["minecraft:cow", "minecraft:sheep", "minecraft:goat", "minecraft:horse", "minecraft:donkey", "minecraft:mule"]) {
    assert.ok(body.includes('"'+id+'":{'), id + " profile must exist");
    const line = body.split(String.fromCharCode(10)).find(value => value.includes('"'+id+'":{'));
    assert.ok(line.includes('grazeBlocks:["minecraft:grass_block"]'), id + " must use grass-block grazing");
  }
  const deerLine = body.split(String.fromCharCode(10)).find(value => value.includes('"tfc:deer":{'));
  assert.ok(deerLine && deerLine.includes("grazeBlocks:["), "deer retains its explicit forage list");
  assert.ok(runtime.includes("const grazeBlocks=getFaunaForageBlocks(profile.grazeBlocks)"));
  assert.ok(runtime.includes("if(needsFood&&grazeBlocks.includes(b.typeId))forageCandidates.push(b)"));
});
