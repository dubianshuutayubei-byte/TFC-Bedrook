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
 const foodData=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/food-profiles.json"),"utf8"));
 const foodIds=new Set(foodData.foods.map(food=>food.id));
 const itemCatalog=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/item-catalog.json"),"utf8"));
 const catalogIds=new Set(Object.values(itemCatalog.categories).flat());
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  for(const [role,itemId] of [["seed",profile.seed],["harvest",profile.harvest]]){
   assert.ok(typeof itemId==="string"&&itemId.startsWith("tfc:"),cropId+" "+role+" item id");
   const file=join(items,itemId.slice(4).split("/").pop()+".json");
   assert.equal(existsSync(file),true,cropId+" "+role+" item file missing: "+file);
   const item=JSON.parse(readFileSync(file,"utf8"))["minecraft:item"];
   assert.equal(item.description.identifier,itemId,cropId+" "+role+" item identifier");
   const catalogAlias=itemId.split(":").pop().split("/").pop();
   assert.ok(catalogIds.has(catalogAlias),cropId+" "+role+" missing from item catalog: "+catalogAlias);
   if(role==="harvest"){
    const foodComponent=item.components?.["tfc:consume_food"];
    assert.equal(Boolean(foodComponent),foodIds.has(itemId.split(":").pop().split("/").pop()),cropId+" harvest food registration must match food catalogue");
    if(foodComponent)assert.equal(foodComponent.itemId,itemId,cropId+" harvest food item bridge");
   }
  }
 }
});
