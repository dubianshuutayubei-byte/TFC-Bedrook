import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyCompostInput } from "../packs/behavior_pack/scripts/core/composter-service.mjs";

const root=join(dirname(fileURLToPath(import.meta.url)),"..");

test("every canonical fruit food is a high-green compost input",()=>{
 const foodDb=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/food-profiles.json"),"utf8"));
 const fruitIds=foodDb.foods
  .filter(food=>food.id.startsWith("food/")&&food.nutrition?.fruit>0)
  .map(food=>"tfc:"+food.id);
 assert.equal(fruitIds.length,20,"the canonical fruit catalogue should be fully covered");
 for(const id of fruitIds){
  assert.deepEqual(classifyCompostInput(id),{type:"green",amount:4},id);
  assert.deepEqual(classifyCompostInput(id,{itemRotten:true}),{type:"green",amount:2},id+" rotten");
 }
});
