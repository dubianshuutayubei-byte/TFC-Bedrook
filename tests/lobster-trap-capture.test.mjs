import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

test("lobster trap block and placeable item are registered", () => {
  const block = readJson("packs/behavior_pack/blocks/lobster_trap.json")["minecraft:block"];
  const item = readJson("packs/behavior_pack/items/lobster_trap.json")["minecraft:item"];
  assert.equal(block.description.identifier, "tfc:lobster_trap");
  assert.equal(item.description.identifier, "tfc:lobster_trap");
  assert.equal(item.components["minecraft:block_placer"].block, "tfc:lobster_trap");
  assert.ok(block.components["tfc:lobster_trap_interaction"]);
  assert.equal(block.components["minecraft:tick"].interval_range[0], 200);
});

test("runtime defines the four shellfish trap targets and baited capture", () => {
  const runtime = readFileSync(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");
  assert.match(runtime, /LOBSTER_TRAP_SPECIES=Object\.freeze\(\["tfc:isopod","tfc:lobster","tfc:crayfish","tfc:horseshoe_crab"\]\)/);
  assert.match(runtime, /LOBSTER_TRAP_BAIT=Object\.freeze\(\["minecraft:cod","minecraft:salmon"\]\)/);
  assert.match(runtime, /function lobsterTrapTick\(block\)/);
  assert.match(runtime, /function lobsterTrapInteract\(player,block\)/);
  assert.match(runtime, /baitUsesRemaining:3/);
  assert.match(runtime, /target\.remove\(\)/);
  assert.match(runtime, /giveCropOutputs\(player,outputs\)/);
  assert.match(runtime, /registerCustomComponent\("tfc:lobster_trap_interaction"/);
});

test("lobster trap texture, loot, and Japanese names are registered", () => {
  const itemAtlas = readJson("packs/resource_pack/textures/item_texture.json").texture_data;
  const terrainAtlas = readJson("packs/resource_pack/textures/terrain_texture.json").texture_data;
  const loot = readJson("packs/behavior_pack/loot_tables/blocks/lobster_trap.json");
  const block = readJson("packs/behavior_pack/blocks/lobster_trap.json")["minecraft:block"];
  const lang = readFileSync(join(root, "packs/resource_pack/texts/ja_JP.lang"), "utf8");
  assert.ok(itemAtlas.tfc_lobster_trap);
  assert.ok(terrainAtlas.tfc_lobster_trap);
  assert.equal(block.components["minecraft:loot"], "loot_tables/blocks/lobster_trap.json");
  assert.equal(loot.pools[0].entries[0].name, "tfc:lobster_trap");
  assert.match(lang, /^item\.tfc:lobster_trap\.name=ロブスタートラップ$/m);
  assert.match(lang, /^tile\.tfc:lobster_trap\.name=ロブスタートラップ$/m);
});
