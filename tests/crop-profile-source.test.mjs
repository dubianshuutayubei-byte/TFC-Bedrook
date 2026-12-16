import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
test("crops.json is the canonical source mirrored by the Bedrock runtime module",()=>{
 const data=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/crops.json"),"utf8"));
 assert.deepEqual(CROP_PROFILES,data);
 assert.equal(Object.keys(CROP_PROFILES).length,29);
});


test("every crop profile seed and harvest item is registered with its canonical identifier",()=>{
 const items=join(root,"packs/behavior_pack/items");
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  for(const [role,itemId] of [["seed",profile.seed],["harvest",profile.harvest]]){
   assert.ok(typeof itemId==="string"&&itemId.startsWith("tfc:"),cropId+" "+role+" item id");
   const file=join(items,itemId.slice(4).split("/").pop()+".json");
   assert.equal(existsSync(file),true,cropId+" "+role+" item file missing: "+file);
   const item=JSON.parse(readFileSync(file,"utf8"))["minecraft:item"];
   assert.equal(item.description.identifier,itemId,cropId+" "+role+" item identifier");
  }
 }
});
