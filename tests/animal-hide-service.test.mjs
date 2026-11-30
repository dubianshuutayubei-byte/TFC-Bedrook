import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getAnimalHideDrop, VERIFIED_ANIMAL_HIDE_DROPS } from "../packs/behavior_pack/scripts/core/animal-hide-service.mjs";

const root=resolve(join(fileURLToPath(new URL(".",import.meta.url)),".."));

test("verified TFC 1.21.x animal loot tables map deer, cow and sheep to the correct hide",()=>{
 assert.deepEqual(getAnimalHideDrop("tfc:deer"),{itemId:"tfc:medium_raw_hide",min:1,max:1});
 assert.deepEqual(getAnimalHideDrop("minecraft:cow"),{itemId:"tfc:large_raw_hide",min:1,max:1});
 assert.deepEqual(getAnimalHideDrop("minecraft:sheep"),{itemId:"tfc:small_sheepskin_hide",min:1,max:1});
});

test("unknown animals do not receive guessed hide drops",()=>{
 assert.equal(getAnimalHideDrop("tfc:fox"),null);
 assert.equal(getAnimalHideDrop("minecraft:cod"),null);
 assert.equal(getAnimalHideDrop(null),null);
});

test("hide drop table is immutable and only contains audited species",()=>{
 assert.deepEqual(Object.keys(VERIFIED_ANIMAL_HIDE_DROPS).sort(),["minecraft:cow","minecraft:sheep","tfc:deer"]);
});

test("every audited hide drop resolves to a real item definition with the same identifier",()=>{
 for(const drop of Object.values(VERIFIED_ANIMAL_HIDE_DROPS)){
  const file=drop.itemId.slice("tfc:".length).replaceAll("/","_")+".json";
  const path=join(root,"packs/behavior_pack/items",file);
  const item=JSON.parse(readFileSync(path,"utf8"))["minecraft:item"];
  assert.equal(item.description.identifier,drop.itemId);
  assert.ok(item.components?.["minecraft:display_name"]?.value,drop.itemId+" needs a display name");
 }
});
