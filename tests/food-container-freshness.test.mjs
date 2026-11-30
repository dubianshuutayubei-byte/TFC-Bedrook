import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

test("opened storage containers are tracked persistently for food freshness",()=>{
 assert.match(runtime,/const TRACKED_FOOD_CONTAINERS_KEY="tfc:tracked_food_containers"/);
 assert.match(runtime,/function trackFoodContainer\(block\)/);
 assert.match(runtime,/block\.getComponent\("minecraft:inventory"\)/);
 assert.match(runtime,/function saveTrackedFoodContainers\(\)/);
 assert.match(runtime,/function loadTrackedFoodContainers\(\)/);
 assert.match(runtime,/world\.setDynamicProperty\(TRACKED_FOOD_CONTAINERS_KEY/);
 assert.match(runtime,/world\.getDimension\(entry\.dimensionId\)/);
});

test("container food uses the same per-stack freshness logic as player inventory",()=>{
 assert.match(runtime,/function tickFoodContainerFreshness\(container,dimension,location,nowTick,\{sealed=false\}=\{\}\)/);
 assert.match(runtime,/advanceStackFreshness\(lore,nowTick,\{temperatureC,baseDecayPerHour:baseDecayPerHour\*\(sealed\?0\.5:1\)\}\)/);
 assert.match(runtime,/tickFoodContainerFreshness\(container,dimension,entry\.location,nowTick,\{sealed:readWorldState\(posKey\(block,"container_sealed"\),false\)===true\}\)/);
 assert.match(runtime,/trackFoodContainer\(event\.block\)/);
});


test("sealed container UI reports each stored food's freshness",()=>{
 assert.match(runtime,/function foodContainerSummary\(container\)/);
 assert.match(runtime,/鮮度 "\+Math\.round\(freshness\)\+"% \/ "\+status/);
 assert.match(runtime,/食品容器を封印しました/);
 assert.match(runtime,/食品容器を開封しました/);
 assert.match(runtime,/foodContainerSummary\(container\)/);
});

test("failed container registry saves are marked dirty and retried on later ticks",()=>{
 assert.match(runtime,/let trackedFoodContainersDirty=false/);
 assert.match(runtime,/catch\(error\)\{trackedFoodContainersDirty=true;[\s\S]*return false;\}/);
 assert.match(runtime,/if\(trackedFoodContainersDirty\)saveTrackedFoodContainers\(\)/);
 assert.match(runtime,/trackedFoodContainersDirty=true;saveTrackedFoodContainers\(\)/);
});

test("oversized food-container registries are truncated and persisted as repairs",()=>{
 assert.match(runtime,/let repaired=entries\.length>128/);
 assert.match(runtime,/if\(repaired\)saveTrackedFoodContainers\(\)/);
});
test("duplicate normalized food-container coordinates are detected during registry load",()=>{
 assert.match(runtime,/const seenKeys=new Set\(\)/);
 assert.match(runtime,/if\(entry\.key!==key\|\|seenKeys\.has\(key\)\)repaired=true/);
});


test("corrupt food-container registry JSON is repaired without confusing read failures with corruption",()=>{
 const start=runtime.indexOf("function loadTrackedFoodContainers()");
 const end=runtime.indexOf("function getBlockInventoryContainer",start);
 const loader=runtime.slice(start,end);
 assert.match(loader,/let raw;\s*try\{raw=world\.getDynamicProperty\(TRACKED_FOOD_CONTAINERS_KEY\);\}\s*catch\(error\).*return;/s);
 assert.match(loader,/let entries;\s*try\{entries=JSON\.parse\(raw\);\}\s*catch\(error\)/s);
 assert.match(loader,/trackedFoodContainers\.clear\(\);trackedFoodContainersDirty=true;saveTrackedFoodContainers\(\)/);
});
