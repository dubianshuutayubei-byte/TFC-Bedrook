import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

test("food freshness is advanced to the current game tick before vessel storage",()=>{
 const start=runtime.indexOf("function prepareFoodForVessel(stack,temperatureC)");
 const end=runtime.indexOf("\nfunction ",start+10);
 const helper=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.ok(helper.includes("advanceStackFreshness(lore,system.currentTick"));
 assert.ok(helper.includes("baseDecayPerHour"));
 assert.ok(helper.includes("advanced.food.freshness"));
 assert.ok(helper.includes("advanced.lore"));
});

test("food that expires immediately before storage is stored as spoiled food",()=>{
 const start=runtime.indexOf("function prepareFoodForVessel(stack,temperatureC)");
 const end=runtime.indexOf("\nfunction ",start+10);
 const helper=runtime.slice(start,end);
 assert.ok(helper.includes("if(advanced.food.spoiled)return{id:\"tfc:spoiled_food\""));
 assert.ok(helper.includes('if(stack.typeId==="tfc:spoiled_food")return{id:"tfc:spoiled_food"'));
});

test("both small and large vessels use the shared freshness-aware storage preparation",()=>{
 const smallStart=runtime.indexOf("async function smallVesselUseUnlocked(player)");
 const smallEnd=runtime.indexOf("\nasync function smallVesselUse(player)",smallStart);
 const small=runtime.slice(smallStart,smallEnd);
 const largeStart=runtime.indexOf("async function largeVesselInteractUnlocked(player,block)");
 const largeEnd=runtime.indexOf("\nasync function largeVesselInteract(player,block)",largeStart);
 const large=runtime.slice(largeStart,largeEnd);
 assert.ok(small.includes("const prepared=prepareFoodForVessel(held,temperatureAt(player.dimension,player.location))"));
 assert.ok(small.includes("insertSmallVesselItem(state,prepared,Date.now())"));
 assert.ok(large.includes("const prepared=prepareFoodForVessel(held,temperature)"));
 assert.ok(large.includes("insertLargeVesselItem(state,prepared,now)"));
 assert.ok(small.includes("const inserted=insertSmallVesselItem(state,prepared,Date.now())"));
 assert.ok(large.includes("const inserted=insertLargeVesselItem(state,prepared,now)"));
});
