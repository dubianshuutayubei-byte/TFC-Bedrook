import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { advanceStackFreshness, readStackFreshness, writeStackFreshness } from "../packs/behavior_pack/scripts/core/food-stack-service.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

test("dropped food entities receive a persistent freshness clock on spawn and load",()=>{
 assert.match(runtime,/const FOOD_DROP_LAST_TICK_KEY="tfc:food_drop_last_tick"/);
 assert.match(runtime,/entitySpawn\.subscribe\(event=>initializeDroppedFoodFreshness\(event\.entity\)\)/);
 assert.match(runtime,/entityLoad\.subscribe\(event=>initializeDroppedFoodFreshness\(event\.entity\)\)/);
 assert.match(runtime,/entity\.setDynamicProperty\(FOOD_DROP_LAST_TICK_KEY,stored\.lastTick\?\?system\.currentTick\)/);
});

test("player pickup transfers elapsed ground time into the matching inventory stack",()=>{
 assert.match(runtime,/beforeEvents\.entityItemPickup\.subscribe\(event=>/);
 assert.match(runtime,/dropped\.getComponent\("minecraft:item"\)\?\.itemStack/);
 assert.match(runtime,/dropped\.getDynamicProperty\(FOOD_DROP_LAST_TICK_KEY\)/);
 assert.match(runtime,/system\.run\(\(\)=>applyDroppedFoodFreshness\(player,itemId,amount,lore,lastTick,dimension,location\)\)/);
 assert.match(runtime,/stack\.setLore\(result\.lore\);container\.setItem\(slot,stack\)/);
});

test("pickup integration uses the documented after-event items collection",()=>{
 assert.match(runtime,/world\.afterEvents\.entityItemPickup\.subscribe\(event=>\{/);
 assert.match(runtime,/for\(const stack of event\.items\?\?\[\]\)recordCropSeedCriteria/);
 assert.doesNotMatch(runtime,/event\.itemStack\?\.typeId/);
});

test("food dropped without prior lore decays from its entity spawn tick",()=>{
 const spawnedAt=1000, pickedAt=73000;
 const seeded=writeStackFreshness([],100,spawnedAt);
 const result=advanceStackFreshness(seeded,pickedAt,{temperatureC:20,baseDecayPerHour:10});
 assert.equal(result.elapsedTicks,72000);
 assert.equal(readStackFreshness(result.lore).lastTick,pickedAt);
 assert.equal(result.food.freshness,90);
});

test("already-aged food keeps its original freshness clock when dropped",()=>{
 const original=writeStackFreshness([],60,5000);
 const result=advanceStackFreshness(original,77000,{temperatureC:20,baseDecayPerHour:10});
 assert.equal(result.food.freshness,50);
});


test("new food output stacks start their freshness clock at creation time",()=>{
 assert.match(runtime,/function createOutputStack\(id,amount=1\)\{[\s\S]*?Object\.hasOwn\(FOOD_DECAY_PROFILES,id\)[\s\S]*?writeStackFreshness\(\[\],100,system\.currentTick\)/);
});


test("timed station jobs capture edible input freshness and restore it to food outputs",()=>{
 assert.match(runtime,/function captureStationFoodFreshness\(player,inputs,nowTick\)/);
 assert.match(runtime,/foodFreshness=captureStationFoodFreshness\(player,recipe\.inputs,system\.currentTick\)/);
 assert.ok(runtime.includes("...(foodFreshness===null?{}:{foodFreshness,foodFreshnessTick:system.currentTick})"));
   assert.ok(runtime.includes("if(FOOD_DECAY_PROFILES[id]!==undefined&&job.foodFreshness!==undefined){"));
});


test("station processing rejects spoiled food inputs before consuming ingredients",()=>{
 assert.match(runtime,/function hasSpoiledStationFoodInput\(player,inputs,nowTick\)/);
 assert.match(runtime,/if\(advanced\.food\.spoiled\)return true/);
 assert.match(runtime,/if\(hasSpoiledStationFoodInput\(player,recipe\.inputs,system\.currentTick\)\)\{player\.sendMessage\("§c腐敗した食品は加工材料に使用できません。"\);return;\}/);
});


test("station food freshness advances through processing and preservation outputs restart at full freshness",()=>{
 assert.match(runtime,/foodFreshness,foodFreshnessTick:system\.currentTick/);
 assert.match(runtime,/preservationOutput\?system\.currentTick:\(Number\.isFinite\(job\.foodFreshnessTick\)\?job\.foodFreshnessTick:system\.currentTick\)/);
 assert.match(runtime,/advanceStackFreshness\(freshnessLore,system\.currentTick,\{temperatureC:temperatureAt\(dimension,location\),baseDecayPerHour:FOOD_DECAY_PROFILES\[id\]\}\)/);
 assert.match(runtime,/preservationOutput\?100:job\.foodFreshness/);
});

test("crop and fruit block harvest drops initialize freshness through the shared output factory",()=>{
 assert.match(runtime,/function spawnBreakDrop\(player,id,amount,location\)\{[\s\S]*?spawnItem\(createOutputStack\(id,amount\),location\)/);
 assert.match(runtime,/if\(brokenId==="tfc:pumpkin_fruit"\)spawnBreakDrop\(player,"tfc:pumpkin",1,event\.block\.location\)/);
 assert.match(runtime,/if\(brokenId==="tfc:melon_fruit"\)spawnBreakDrop\(player,"tfc:melon",1,event\.block\.location\)/);
 assert.match(runtime,/spawnBreakDrop\(player,harvestItem,amount,event\.block\.location\)/);
});
