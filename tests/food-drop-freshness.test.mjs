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
 assert.match(runtime,/world\.afterEvents\.entityPickupItem\.subscribe\(event=>\{/);
 assert.match(runtime,/for\(const stack of event\.items\?\?\[\]\)recordCropSeedCriteria/);
 assert.doesNotMatch(runtime,/event\.itemStack\?\.typeId/);
});

test("food dropped without prior lore decays from its entity spawn tick",()=>{
 const spawnedAt=1000, pickedAt=72001000;
 const seeded=writeStackFreshness([],100,spawnedAt);
 const result=advanceStackFreshness(seeded,pickedAt,{temperatureC:20,baseDecayPerHour:10});
 assert.equal(result.elapsedTicks,72000000);
 assert.equal(readStackFreshness(result.lore).lastTick,pickedAt);
 assert.equal(result.food.freshness,90);
});

test("already-aged food keeps its original freshness clock when dropped",()=>{
 const original=writeStackFreshness([],60,5000);
 const result=advanceStackFreshness(original,72005000,{temperatureC:20,baseDecayPerHour:10});
 assert.equal(result.food.freshness,50);
});
