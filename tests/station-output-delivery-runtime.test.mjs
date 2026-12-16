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
 const token=section.indexOf("const token=stationOutputToken(key,id)");
 const spawn=section.indexOf("spawnRecoverableDrop({dimension,location},createOutputStack(id,n),token)",token);
 const guard=section.indexOf("if(!spawnRecoverableDrop",token);
 const mark=section.indexOf("job=markStationOutputDelivered(job,id)",spawn);
 assert.ok(start>=0&&end>start,"station completion handler exists");
 assert.ok(token>=0&&spawn>token&&guard>token&&mark>guard,"failed or unconfirmed spawn must be rejected before the output is marked delivered");
 assert.ok(section.includes("if(!writeWorldState(key,job))throw new Error"),"delivery acknowledgement must be persisted before moving to the next output");
 assert.ok(runtime.includes("function stationOutputToken(key,itemId)"),"each job output must have a stable idempotency token");
 assert.ok(section.includes("markStationJobRecoverable(job)"),"failed output remains recoverable");
});

test("station output drops enter the same dropped-food freshness clock",()=>{
 const start=runtime.indexOf("function initializeDroppedFoodFreshness(entity)");
 const end=runtime.indexOf("\nfunction applyDroppedFoodFreshness",start);
 const initializer=runtime.slice(start,end);
 assert.ok(runtime.includes("spawnRecoverableDrop({dimension,location},createOutputStack(id,n),token)"));
 assert.ok(runtime.includes("function spawnRecoverableDrop(block,stack,token)"));
 assert.ok(initializer.includes("FOOD_DECAY_PROFILES[stack?.typeId]===undefined"));
 assert.ok(initializer.includes("entity.setDynamicProperty(FOOD_DROP_LAST_TICK_KEY,stored.lastTick??system.currentTick)"));
 assert.ok(runtime.includes("world.afterEvents.entitySpawn.subscribe(event=>initializeDroppedFoodFreshness(event.entity))"));
 assert.ok(runtime.includes("world.afterEvents.entityLoad.subscribe(event=>initializeDroppedFoodFreshness(event.entity))"));
});

test("recoverable drops fail closed when entity reconciliation cannot be queried",()=>{
 const start=runtime.indexOf("function hasRecoverableDrop(dimension,location,token)");
 const end=runtime.indexOf("\nfunction dropBatchId",start);
 const section=runtime.slice(start,end);
 assert.ok(section.includes("catch(error){console.warn(\"[TFC-Bedrook] drop reconciliation query failed:\",error);return null;}"));
 assert.ok(section.includes("if(existing===null)return false;"),"unknown drop state must not create a possible duplicate");
});
