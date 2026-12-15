import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { classifyCompostInput } from "../packs/behavior_pack/scripts/core/composter-service.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const fruits=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/fruit-plants.json"),"utf8"));

test("all 20 fruit-plant harvest products are accepted as high-green compost inputs",()=>{
 const products=Object.entries(fruits).map(([name,profile])=>[name,profile.product]);
 assert.equal(products.length,20);
 for(const [name,product] of products){
  assert.deepEqual(classifyCompostInput(product),{type:"green",amount:4},name+" compost input");
  assert.deepEqual(classifyCompostInput(product,{itemRotten:true}),{type:"green",amount:2},name+" rotten compost input");
 }
});
