import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { grazeAnimal } from "../packs/behavior_pack/scripts/core/fauna-service.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

test("grazing reduces hunger without producing negative needs",()=>{
  const animal={species:"minecraft_cow",hunger:40,thirst:12};
  const next=grazeAnimal(animal,{hungerReduction:15});
  assert.equal(next.hunger,25);
  assert.equal(next.thirst,12);
  assert.equal(animal.hunger,40);
});

test("grazing clamps hunger at zero",()=>{
  const next=grazeAnimal({hunger:4},{hungerReduction:15});
  assert.equal(next.hunger,0);
});

test("runtime grazing consumes one nearby forage block only when hungry",()=>{
  assert.match(runtime,/if\(state\.hunger>=25&&forageCandidates\.length&&forageNow-lastGraze>=1200\)/);
  assert.match(runtime,/if\(\(needsWater\|\|\(needsFood\&\&hasLocalFoodSource\)\)\&\&forageNow-lastForageScan>=200\)/,"animals without a current need or local food source must skip the 27-block scan");
  assert.match(runtime,/Aquatic fauna without terrestrial thirst or forage profiles skip all 27 block reads/);
  assert.match(runtime,/forageNow-lastForageScan>=200/);
  assert.match(runtime,/forage\.setType\("minecraft:dirt"\)/);
  assert.match(runtime,/forage\.setType\("minecraft:air"\)/);
  assert.match(runtime,/grazeAnimal\(state,\{hungerReduction:15,currentTime:currentDay\}\)/);
});

test("an animal performs at most one forage action per scan tick",()=>{
 assert.match(runtime,/let grazedThisTick=false;/);
 assert.match(runtime,/grazedThisTick=true;/);
 assert.match(runtime,/if\(!grazedThisTick&&groundForageProfile&&state\.hunger>=25/);
});

test("dropped animal feed is freshness-checked at the animal location before it can be consumed",()=>{
 const start=runtime.indexOf("function isAnimalFoodSpoiled");
 const end=runtime.indexOf("function consumeDroppedAnimalFood",start);
 const freshness=runtime.slice(start,end);
 assert.ok(start>=0&&end>start,"dropped feed freshness guard must exist");
 assert.match(freshness,/FOOD_DECAY_PROFILES\[stack\?\.typeId\]/);
 assert.match(freshness,/advanceStackFreshness\(stack\.getLore\?\.\(\)\?\?\[\],system\.currentTick/);
 assert.match(freshness,/temperatureAt\(dimension,location\)/);
 assert.match(freshness,/freshness\.food\.spoiled===true/);
 const pickupStart=runtime.indexOf("function consumeDroppedAnimalFood");
 const pickupEnd=runtime.indexOf("function findNearbyNestBox",pickupStart);
 const pickup=runtime.slice(pickupStart,pickupEnd);
 assert.match(pickup,/isAnimalFoodSpoiled\\(stack,dropped\\.dimension,dropped\\.location\\)/);
 assert.ok(pickup.indexOf("isAnimalFoodSpoiled(stack,dropped.dimension,dropped.location)")<pickup.indexOf("grazeAnimal(state"),"spoiled feed must be rejected before applying hunger relief");
});
test("freshness lookup failures fail closed instead of granting animal feed",()=>{
 const start=runtime.indexOf("function isAnimalFoodSpoiled");
 const end=runtime.indexOf("function consumeDroppedAnimalFood",start);
 assert.match(runtime.slice(start,end),/catch\(error\)[\s\S]*return true/);
});

test("manual feeding rejects spoiled food before removing the held item",()=>{
 const start=runtime.indexOf("const acceptedFeed=");
 const end=runtime.indexOf("const currentDay=world.getDay(),currentTime=currentAnimalDay(),isHungry=canFeedAnimal",start);
 const handler=runtime.slice(start,end);
 assert.match(handler,/if\(isAnimalFoodSpoiled\(held,player\.dimension,player\.location\)\)/);
 assert.match(handler,/腐敗した食品は動物の餌にできません/);
 assert.ok(handler.indexOf("isAnimalFoodSpoiled(held,player.dimension,player.location)")<handler.indexOf("take(player,held.typeId,1)"),"spoiled food must be rejected before consumption");
});
