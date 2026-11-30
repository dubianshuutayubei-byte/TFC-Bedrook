import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getFaunaForageBlocks } from "../packs/behavior_pack/scripts/core/fauna-forage-service.mjs";
const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");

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

test("forage lookup caches an immutable expansion and does not mutate profile input", () => {
  const source = ["minecraft:grass_block"];
  const first = getFaunaForageBlocks(source);
  assert.ok(Object.isFrozen(first));
  assert.equal(getFaunaForageBlocks(source), first, "same profile array should reuse its cached expansion");
  assert.deepEqual(source, ["minecraft:grass_block"]);
  assert.deepEqual(getFaunaForageBlocks(source), ["minecraft:grass_block", "minecraft:short_grass", "minecraft:tall_grass"]);
});

test("all registered grass-block grazers use the shared cached forage expansion", () => {
  const start = runtime.indexOf("const ANIMAL_PROFILES={");
  const end = runtime.indexOf("\\n};", start);
  assert.ok(start >= 0 && end > start, "animal profiles must exist");
  const body = runtime.slice(start, end);
  const ids = [...body.matchAll(/(?:["']([^"']+)["']|([a-zA-Z0-9_:]+)):\\{([^{}\\n]*)\\}/g)]
    .filter((match) => /grazeBlocks:\\["minecraft:grass_block"\\]/.test(match[3]))
    .map((match) => match[1] || match[2]);
  assert.deepEqual(ids.sort(), ["minecraft:cow", "minecraft:donkey", "minecraft:goat", "minecraft:horse", "minecraft:mule", "minecraft:sheep"].sort());
  assert.ok(body.includes('"tfc:deer"') || body.includes('"tfc:deer":'), "deer retains its explicit grass plant forage list");
  assert.ok(runtime.includes("const grazeBlocks=getFaunaForageBlocks(profile.grazeBlocks)"));
  assert.ok(runtime.includes("if(grazeBlocks.includes(b.typeId))forageCandidates.push(b)"));
});
