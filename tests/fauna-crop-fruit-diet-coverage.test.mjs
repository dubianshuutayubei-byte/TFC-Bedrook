import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getFaunaDietItems, getFaunaDietSpecies, hasFaunaDietItem } from "../packs/behavior_pack/scripts/core/fauna-diet-service.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const crops=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/crops.json"),"utf8"));
const fruitPlants=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/fruit-plants.json"),"utf8"));
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const itemFiles=readdirSync(join(root,"packs/behavior_pack/items")).filter(name=>name.endsWith(".json"));
const registeredItems=new Set(itemFiles.map(name=>{
 const definition=JSON.parse(readFileSync(join(root,"packs/behavior_pack/items",name),"utf8"));
 return definition["minecraft:item"]?.description?.identifier;
}).filter(Boolean));

test("every fruit-plant harvest is accepted by species whose official diet includes fruit",()=>{
 const fruitSpecies=getFaunaDietSpecies().filter(species=>getFaunaDietItems(species).includes("tfc:fruit"));
 assert.ok(fruitSpecies.length>0,"at least one species must have a fruit diet");
 for(const [plant,profile] of Object.entries(fruitPlants)){
  assert.ok(profile.product,"fruit plant product is registered in its profile: "+plant);
  assert.ok(registeredItems.has(profile.product),"fruit plant harvest item is registered: "+profile.product);
  for(const species of fruitSpecies){
   assert.ok(hasFaunaDietItem(species,profile.product),species+" must accept "+profile.product+" from "+plant);
  }
 }
});

test("vegetable crop harvests are accepted by species whose official diet includes vegetables",()=>{
 const vegetableSpecies=getFaunaDietSpecies().filter(species=>getFaunaDietItems(species).includes("tfc:vegetable"));
 assert.ok(vegetableSpecies.length>0,"at least one species must have a vegetable diet");
 const vegetableCrops=Object.entries(crops).filter(([,profile])=>String(profile.category).includes("vegetable"));
 assert.ok(vegetableCrops.length>0);
 for(const [crop,profile] of vegetableCrops){
  for(const species of vegetableSpecies){
   const harvestItem=profile.harvest;
   assert.ok(registeredItems.has(harvestItem),"crop harvest item is registered: "+harvestItem);
   assert.ok(hasFaunaDietItem(species,harvestItem),species+" must accept "+harvestItem+" harvested from "+crop);
  }
 }
});

test("pickable bell pepper crops deliver green then colored mature harvests",()=>{
 assert.match(runtime,/const harvestItem=pickable&&harvestAge>=3\?"tfc:"\+cropType:profile\.harvest/);
 for(const species of getFaunaDietSpecies().filter(species=>getFaunaDietItems(species).includes("tfc:vegetable"))){
  for(const item of ["tfc:red_bell_pepper","tfc:yellow_bell_pepper"]){
   assert.ok(registeredItems.has(item),"mature pepper item is registered: "+item);
   assert.ok(hasFaunaDietItem(species,item),species+" must accept mature harvest "+item);
  }
 }
});

test("manual and dropped-food feeding share the same expanded species diet",()=>{
 assert.match(runtime,/function getAnimalFeedItems\(profile\)\{\s*return hasFaunaDiet\(profile\.speciesId\)\?getFaunaDietItems\(profile\.speciesId\):\(profile\.feedItems\?\?\[\]\);/);
 assert.match(runtime,/if\(!getAnimalFeedItems\(profile\)\.includes\(held\.typeId\)\)return;/);
 assert.match(runtime,/if\(getAnimalFeedItems\(profile\)\.includes\(held\?\.typeId\)\)/);
 assert.match(runtime,/hasFaunaDietItem\(profile\.speciesId,stack\.typeId\)/);
});

test("every concrete expanded animal feed item is registered",()=>{
 for(const species of getFaunaDietSpecies()){
  for(const itemId of getFaunaDietItems(species)){
   if(itemId.startsWith("tfc:")){
    assert.ok(registeredItems.has(itemId),species+" references unregistered expanded feed "+itemId);
   }
  }
 }
});

test("expanded diets contain no duplicate item IDs",()=>{
 for(const species of getFaunaDietSpecies()){
  const items=getFaunaDietItems(species);
  assert.equal(new Set(items).size,items.length,species+" diet item IDs must be unique");
 }
});

test("dropped livestock feed advances freshness and spoils before it can be eaten",()=>{
 const start=runtime.indexOf("function consumeDroppedAnimalFood(entity,profile,state){");
 const end=runtime.indexOf("\nfunction findNearbyNestBox",start);
 const consumer=runtime.slice(start,end);
 assert.ok(start>=0&&end>start,"dropped food consumer must exist");
 assert.match(consumer,/advanceStackFreshness\(stack\.getLore\?\.\(\)\?\?\[\],system\.currentTick/);
 assert.match(consumer,/temperatureAt\(entity\.dimension,dropped\.location\)/);
 assert.match(consumer,/if\(freshness\.food\.spoiled\)/);
 assert.match(consumer,/new ItemStack\("tfc:spoiled_food",stack\.amount\)/);
 assert.match(consumer,/stack\.setLore\(freshness\.lore\)/);
 assert.match(consumer,/const remainderStack=new ItemStack\(stack\.typeId,stack\.amount-1\);\s*remainderStack\.setLore\(stack\.getLore\(\)\);/);
});
test("spoiled food cannot enter manual or dropped animal feeding",()=>{
 for(const species of getFaunaDietSpecies()){
  assert.equal(hasFaunaDietItem(species,"tfc:spoiled_food"),false,species+" must reject spoiled food");
 }
 assert.match(runtime,/new ItemStack\("tfc:spoiled_food",stack\.amount\)/);
 assert.match(runtime,/if\(!getAnimalFeedItems\(profile\)\.includes\(held\.typeId\)\)return;/);
 assert.match(runtime,/hasOfficialDiet\?hasFaunaDietItem\(profile\.speciesId,stack\.typeId\)/);
});


test("manual animal feeding advances freshness and rejects spoiled food before consuming it",()=>{
 const start=runtime.indexOf("async function animalInteract(player,entity){");
 const end=runtime.indexOf("\nfunction runFaunaSocialCohesion",start);
 assert.ok(start>=0&&end>start,"manual animal interaction handler must exist");
 const handler=runtime.slice(start,end);
 const diet=handler.indexOf("if(!getAnimalFeedItems(profile).includes(held.typeId))return;");
 const freshness=handler.indexOf("advanceStackFreshness(held.getLore?.()??[],system.currentTick");
 const spoiled=handler.indexOf("if(freshness.food.spoiled)");
 const consume=handler.indexOf("if(!take(player,held.typeId,1))return;");
 assert.ok(diet>=0&&freshness>diet&&spoiled>freshness&&consume>spoiled,"manual feeding must validate freshness before consuming the item");
 assert.match(handler,/temperatureAt\(player\.dimension,player\.location\)/);
 assert.match(handler,/inv\(player\)\?\.setItem\(player\.selectedSlotIndex,held\)/);
 assert.match(handler,/この餌は腐敗しているため、動物には与えられません/);
});
