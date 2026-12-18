import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
import { PROCESSING_RECIPES } from "../packs/behavior_pack/scripts/core/processing-recipes.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const itemDir=join(root,"packs/behavior_pack/items");
const itemIds=new Set(readdirSync(itemDir).filter(name=>name.endsWith(".json")).map(name=>JSON.parse(readFileSync(join(itemDir,name),"utf8"))["minecraft:item"].description.identifier));
const foodDb=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/food-profiles.json"),"utf8"));
const foodAliases={milk_bottle:"milk"};
const foodIds=new Set(foodDb.foods.map(food=>"tfc:"+food.id));
const edibleIds=new Set(readdirSync(itemDir).filter(name=>name.endsWith(".json")).map(name=>JSON.parse(readFileSync(join(itemDir,name),"utf8"))["minecraft:item"]).filter(item=>item.components?.["tfc:consume_food"]).map(item=>item.description.identifier));

test("all canonical crop profiles have registered seed and harvest items and valid climate ranges",()=>{
 assert.equal(Object.keys(CROP_PROFILES).length,29);
 for(const [id,p] of Object.entries(CROP_PROFILES)){
  assert.ok(itemIds.has(p.seed),id+" seed item is missing: "+p.seed);
  assert.ok(itemIds.has(p.harvest),id+" harvest item is missing: "+p.harvest);
  assert.ok(Number.isFinite(p.minTemperatureC)&&Number.isFinite(p.maxTemperatureC)&&p.minTemperatureC<=p.maxTemperatureC,id+" temperature range");
  assert.ok(Number.isFinite(p.minHydration)&&Number.isFinite(p.maxHydration)&&p.minHydration>=0&&p.maxHydration<=100&&p.minHydration<=p.maxHydration,id+" hydration range");
  for(const nutrient of ["nitrogen","phosphorus","potassium"]){
   const effect=p.nutrientEffects?.[nutrient]??0;
   assert.ok(Number.isFinite(effect),id+" nutrient effect "+nutrient);
  }
 }
});

test("every edible crop harvest item has a matching canonical freshness and nutrition profile",()=>{
 const missing=[...edibleIds].filter(id=>id.startsWith("tfc:")&&!foodIds.has("tfc:"+(foodAliases[id.slice(4)]??id.slice(4))));
 assert.deepEqual(missing,[]);
});

test("every canonical food profile is reachable by a runtime item freshness profile",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 const start=runtime.indexOf("const FOOD_DECAY_PROFILES={");
 const end=runtime.indexOf("};",start);
 assert.ok(start>=0&&end>start,"runtime food decay catalogue exists");
 const decay=JSON.parse(runtime.slice(start+"const FOOD_DECAY_PROFILES=".length,end+1));
 const runtimeAliases={milk:"tfc:milk_bottle"};
 const missing=foodDb.foods.filter(profile=>{
  const itemId=runtimeAliases[profile.id]??("tfc:"+profile.id);
  return !Number.isFinite(decay[itemId])||decay[itemId]<0;
 }).map(profile=>profile.id);
 assert.deepEqual(missing,[],"all food profiles must decay in inventory and food containers");
});

test("every edible crop harvest has a runtime freshness decay profile",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 const start=runtime.indexOf("const FOOD_DECAY_PROFILES={");
 const end=runtime.indexOf("};",start);
 assert.ok(start>=0&&end>start,"runtime food decay catalogue exists");
 const decay=JSON.parse(runtime.slice(start+"const FOOD_DECAY_PROFILES=".length,end+1));
 const missing=[];
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  if(!edibleIds.has(profile.harvest))continue;
  const rate=decay[profile.harvest];
  if(!Number.isFinite(rate)||rate<0)missing.push({cropId,harvest:profile.harvest,rate});
 }
 assert.deepEqual(missing,[],"edible crop harvests must decay in player inventory and food containers");
});

test("every drying and smoking station output is a registered edible food with preservation metadata",()=>{
 const routes=[
  ...PROCESSING_RECIPES.drying_rack,
  ...PROCESSING_RECIPES.smokehouse
 ];
 assert.ok(routes.length>=5);
 for(const recipe of routes){
  for(const id of Object.keys(recipe.outputs)){
   assert.ok(itemIds.has(id),recipe.id+" output item is registered: "+id);
   assert.ok(edibleIds.has(id),recipe.id+" output is edible: "+id);
   assert.ok(foodIds.has(id),recipe.id+" output has a freshness profile: "+id);
   const profile=foodDb.foods.find(food=>"tfc:"+food.id===id);
   assert.ok(profile,recipe.id+" output profile");
   assert.ok(["dried","salted","smoked"].includes(profile.preservation),recipe.id+" must produce a preservation profile");
  }
 }
});


test("generated crop data stays byte-for-byte equivalent in meaning to the runtime profile registry",()=>{
 const exported=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/crops.json"),"utf8"));
 assert.deepEqual(exported,CROP_PROFILES,"data/crops.json must be regenerated whenever crop-profiles.mjs changes");
});
