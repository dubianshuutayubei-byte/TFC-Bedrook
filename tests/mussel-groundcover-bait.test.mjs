import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

test("mussel groundcover is registered as a placeable block and item", () => {
  const block = readJson("packs/behavior_pack/blocks/groundcover_mussel.json")["minecraft:block"];
  const item = readJson("packs/behavior_pack/items/groundcover_mussel.json")["minecraft:item"];
  const loot = readJson("packs/behavior_pack/loot_tables/blocks/groundcover_mussel.json");
  assert.equal(block.description.identifier, "tfc:groundcover/mussel");
  assert.equal(item.description.identifier, "tfc:groundcover/mussel");
  assert.equal(item.components["minecraft:block_placer"].block, "tfc:groundcover/mussel");
  assert.equal(block.components["minecraft:loot"], "loot_tables/blocks/groundcover_mussel.json");
  assert.equal(loot.pools[0].entries[0].name, "tfc:groundcover/mussel");
});

test("mussel groundcover is accepted as lobster trap bait", () => {
  const runtime = readFileSync(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");
  assert.match(runtime, /LOBSTER_TRAP_BAIT=Object\.freeze\(\["minecraft:cod","minecraft:salmon","tfc:groundcover\/mussel"\]\)/);
});

test("mussel texture and Japanese names are registered", () => {
  const itemAtlas = readJson("packs/resource_pack/textures/item_texture.json").texture_data;
  const terrainAtlas = readJson("packs/resource_pack/textures/terrain_texture.json").texture_data;
  const lang = readFileSync(join(root, "packs/resource_pack/texts/ja_JP.lang"), "utf8");
  assert.ok(itemAtlas.tfc_groundcover_mussel);
  assert.ok(terrainAtlas.tfc_groundcover_mussel);
  assert.ok(existsSync(join(root, "packs/resource_pack/textures/items/tfc_groundcover_mussel.png")));
  assert.ok(existsSync(join(root, "packs/resource_pack/textures/blocks/tfc_groundcover_mussel.png")));
  assert.match(lang, /^item\.tfc:groundcover\/mussel\.name=ムール貝$/m);
  assert.match(lang, /^tile\.tfc:groundcover\/mussel\.name=ムール貝$/m);
});
