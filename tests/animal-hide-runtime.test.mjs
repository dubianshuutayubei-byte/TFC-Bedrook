import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const catalog=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/item-catalog.json"),"utf8"));

test("animal death runtime event spawns only catalog-backed audited hide drops",()=>{
 assert.match(runtime,/import \{ getAnimalHideDrop \} from "\.\/core\/animal-hide-service\.mjs"/);
 assert.match(runtime,/world\.afterEvents\.entityDie\.subscribe\(event=>/);
 assert.match(runtime,/getAnimalHideDrop\(entity\.typeId\)/);
 assert.match(runtime,/entity\.dimension\.spawnItem\(new ItemStack\(drop\.itemId,amount\),entity\.location\)/);
 for(const id of ["tfc:medium_raw_hide","tfc:large_raw_hide","tfc:small_sheepskin_hide"])assert.ok(catalog.registeredIdentifiers.includes(id),id);
});

test("small sheepskin item has a registered TFC identifier and Japanese display name",()=>{
 const item=JSON.parse(readFileSync(join(root,"packs/behavior_pack/items/small_sheepskin_hide.json"),"utf8"));
 assert.equal(item["minecraft:item"].description.identifier,"tfc:small_sheepskin_hide");
 assert.ok(readFileSync(join(root,"packs/resource_pack/texts/ja_JP.lang"),"utf8").includes("item.tfc:small_sheepskin_hide.name=小型羊皮"));
});
