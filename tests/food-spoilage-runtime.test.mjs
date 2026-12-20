import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { ticksToHours, validateFoodDatabase } from "../packs/behavior_pack/scripts/core/food-service.mjs";
import { readStackFreshness } from "../packs/behavior_pack/scripts/core/food-stack-service.mjs";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const ids=["raw_meat","cooked_meat","grain","maize","potato","vegetable","fruit","milk_bottle","dried_meat","dried_fruit","dried_vegetables","barley","oat","rye","beet","cabbage","carrot","garlic","onion","squash","lentils","soybean","peanuts","bread","rice","cassava","green_beans","pumpkin","melon","tomato","green_bell_pepper","radish","salted_meat","smoked_meat"];
test("inventory food freshness is stored on each ItemStack lore",()=>{
 assert.match(runtime,/advanceStackFreshness\(lore,nowTick,\{temperatureC,baseDecayPerHour:baseDecayPerHour\*\(sealed\?0\.5:1\)\}\)/);
 assert.match(runtime,/stack\.setLore\(result\.lore\);container\.setItem\(slot,stack\)/);
 assert.match(runtime,/readStackFreshness\(event\.itemStack\?\.getLore\?\.\(\)\?\?\[\]\)/);
 assert.match(runtime,/new ItemStack\("tfc:spoiled_food",stack\.amount\)/);
 assert.doesNotMatch(runtime,/FOOD_FRESHNESS_KEY/);
});
test("all edible inventory items identify themselves to the freshness tracker",()=>{
 for(const id of ids){const item=JSON.parse(readFileSync(join(root,"packs/behavior_pack/items",id+".json"),"utf8"));assert.equal(item["minecraft:item"].components["tfc:consume_food"].itemId,"tfc:"+id);}
});
test("stack lore freshness is preserved and readable after movement",()=>{
 const lore=["鮮度: 73%","§0TFCFRESH:73:1000"];
 assert.deepEqual(readStackFreshness(lore),{freshness:73,lastTick:1000});
});
test("Bedrock ticks convert to real elapsed hours for food spoilage",()=>{
 assert.equal(ticksToHours(72000),1);
 assert.equal(ticksToHours(1200),1/60);
 assert.equal(ticksToHours(0),0);
 assert.equal(ticksToHours(-100),0);
});

test("every edible item has a freshness decay profile",()=>{
 const files=readdirSync(join(root,"packs/behavior_pack/items")).filter(name=>name.endsWith(".json"));
 assert.match(runtime,/const FOOD_DECAY_PROFILES=\{/);
 const missing=[];
 for(const file of files){
  const item=JSON.parse(readFileSync(join(root,"packs/behavior_pack/items",file),"utf8"))["minecraft:item"];
  if(item.components?.["tfc:consume_food"]&&!runtime.includes(JSON.stringify(item.description.identifier)+":"))missing.push(item.description.identifier);
 }
 assert.deepEqual(missing,[]);
});

test("runtime decay rates stay synchronized with canonical food profiles",()=>{
 const database=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/food-profiles.json"),"utf8"));
 const start=runtime.indexOf("const FOOD_DECAY_PROFILES=");
 assert.notEqual(start,-1);
 const end=runtime.indexOf(";",start);
 const source=runtime.slice(start,end);
 const runtimeRates=new Map([...source.matchAll(/"([^"]+)":([0-9]+[.]?[0-9]*)/g)].map(match=>[match[1],Number(match[2])]));
 const aliases={milk:"milk_bottle"};
 const expected=new Map(database.foods.map(food=>["tfc:"+(aliases[food.id]??food.id),food.baseDecayPerHour]));
 assert.deepEqual([...runtimeRates].sort(([a],[b])=>a.localeCompare(b)),[...expected].sort(([a],[b])=>a.localeCompare(b)));
});

test("every edible item has a label in the food freshness UI",()=>{
 const ui=readFileSync(join(root,"packs/behavior_pack/scripts/ui/main-menu.js"),"utf8");
 const files=readdirSync(join(root,"packs/behavior_pack/items")).filter(name=>name.endsWith(".json"));
 const missing=[];
 for(const file of files){
  const item=JSON.parse(readFileSync(join(root,"packs/behavior_pack/items",file),"utf8"))["minecraft:item"];
  if(item.components?.["tfc:consume_food"]&&!ui.includes(JSON.stringify(item.description.identifier)))missing.push(item.description.identifier);
 }
 assert.deepEqual(missing,[]);
});

test("the complete food profile database validates and preserves intended methods",()=>{
 const database=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/food-profiles.json"),"utf8"));
 assert.equal(validateFoodDatabase(database).foodCount,database.foods.length);
 const methods=new Map(database.foods.map(food=>[food.id,food.preservation??"none"]));
 assert.equal(methods.get("dried_meat"),"dried");
 assert.equal(methods.get("dried_fruit"),"dried");
 assert.equal(methods.get("dried_vegetables"),"dried");
 assert.equal(methods.get("salted_meat"),"salted");
 assert.equal(methods.get("smoked_meat"),"smoked");
});

test("preserved station foods decay at rates matching their preservation multipliers",()=>{
 const db=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/food-profiles.json"),"utf8"));
 const get=id=>db.foods.find(food=>food.id===id).baseDecayPerHour;
 const fruitRates=db.foods.filter(food=>food.id.startsWith("food/")).map(food=>food.baseDecayPerHour);
 const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-12,`${actual} is not close to ${expected}`);
 close(get("dried_meat"),0.16*0.2);
 close(get("dried_vegetables"),0.1*0.2);
 close(get("salted_meat"),0.16*0.35);
 close(get("smoked_meat"),0.16*0.2);
 close(get("dried_fruit"),Math.min(...fruitRates)*0.2);
});
test("station runtime carries consumed food freshness into food outputs",()=>{
 assert.match(runtime,/advanceStationFoodFreshness\\(stacks,inputs,Object\\.keys\\(FOOD_DECAY_PROFILES\\),nowTick,\\{temperatureC\\}\\)/);
 assert.match(runtime,/foodFreshnessState=getStationInputFoodFreshness\(player,recipe\.inputs\)/);
 assert.match(runtime,/foodFreshnessState\?\.spoiledInput/);\n assert.match(runtime,/傷んだ食材は加工に使用できません/);\n assert.match(runtime,/foodFreshness\}:\{\}\),playerId/);
 assert.match(runtime,/createOutputStack\(id,n,job\.foodFreshness\)/);
 assert.match(runtime,/stack\.setLore\(writeStackFreshness\(\[\],freshness,system\.currentTick\)\)/);
});
