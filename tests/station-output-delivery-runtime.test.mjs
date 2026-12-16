import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

test("station output is marked delivered only after a dropped item entity is created",()=>{
 const start=runtime.indexOf("function completeStationJob(key,dimension,location)");
 const end=runtime.indexOf("\nfunction recoverPlayerStationJobs",start);
 const section=runtime.slice(start,end);
 const spawn=section.indexOf("const dropped=dimension.spawnItem(createOutputStack(id,n),location)");
 const guard=section.indexOf("if(!dropped)throw new Error",spawn);
 const mark=section.indexOf("job=markStationOutputDelivered(job,id)",spawn);
 assert.ok(start>=0&&end>start,"station completion handler exists");
 assert.ok(spawn>=0&&guard>spawn&&mark>guard,"failed spawn must be rejected before the output is marked delivered");
 assert.ok(section.includes("markStationJobRecoverable(job)"),"failed output remains recoverable");
});

test("station output drops enter the same dropped-food freshness clock",()=>{
 const start=runtime.indexOf("function initializeDroppedFoodFreshness(entity)");
 const end=runtime.indexOf("\nfunction applyDroppedFoodFreshness",start);
 const initializer=runtime.slice(start,end);
 assert.ok(runtime.includes("dimension.spawnItem(createOutputStack(id,n),location)"));
 assert.ok(initializer.includes("FOOD_DECAY_PROFILES[stack?.typeId]===undefined"));
 assert.ok(initializer.includes("entity.setDynamicProperty(FOOD_DROP_LAST_TICK_KEY,stored.lastTick??system.currentTick)"));
 assert.match(runtime,/entitySpawn\.subscribe\(entity=>initializeDroppedFoodFreshness\(entity\)\)/);
});
