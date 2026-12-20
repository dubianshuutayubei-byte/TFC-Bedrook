import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const runtime = read("../packs/behavior_pack/scripts/gameplay-runtime.js");
const block = JSON.parse(read("../packs/behavior_pack/blocks/large_vessel.json"))["minecraft:block"];
const item = JSON.parse(read("../packs/behavior_pack/items/large_vessel.json"))["minecraft:item"];
const unfired = JSON.parse(read("../packs/behavior_pack/items/unfired_large_vessel.json"))["minecraft:item"];

test("large vessel block and placed item share the correct identifier", () => {
  assert.equal(block.description.identifier, "tfc:large_vessel");
  assert.equal(item.description.identifier, "tfc:large_vessel");
  assert.equal(item.components["minecraft:block_placer"].block, "tfc:large_vessel");
  assert.ok(block.components["tfc:large_vessel_interaction"]);
});

test("large vessel storage is connected to the runtime and kiln firing recipe", () => {
  assert.match(runtime, /largeVesselInteract/);
  assert.match(runtime, /insertLargeVesselItem/);
  assert.match(runtime, /removeLargeVesselItem/);
  assert.match(runtime, /toggleLargeVesselSeal/);
  assert.match(runtime, /大型食品壺: 5個/);
  assert.match(runtime, /大型食品壺には食品だけを収納できます/);
  assert.match(runtime, /function sealLargeVesselWithClaySeal/);
  assert.match(runtime, /held\?\.typeId!=="tfc:clay_seal"/);
  assert.match(runtime, /block\.typeId==="tfc:large_vessel"\)\{sealLargeVesselWithClaySeal/);
  assert.match(runtime, /dropLargeVesselContents/);
  assert.match(runtime, /onBreak:a=>dropLargeVesselContents\(a.block\)/);
  assert.equal(unfired.description.identifier, "tfc:unfired_large_vessel");
});

test("large vessel extraction uses rollback-safe item delivery",()=>{
 assert.match(runtime,/if\(!deliverBarrelStack\(player,stack\)\)\{/);
 assert.match(runtime,/large vessel extraction rollback failed/);
 assert.doesNotMatch(runtime,/const rest=container\.addItem\(stack\);\s*if\(rest\)player\.dimension\.spawnItem\(rest,player\.location\);/);
});

test("large vessel break atomically queues complete snapshots before clearing source state",()=>{
 const start=runtime.indexOf("function dropLargeVesselContents(block){");
 const end=runtime.indexOf("\nfunction vesselSlotLabel",start);
 const handler=runtime.slice(start,end);
 assert.match(runtime,/function enqueueContainerDropBatch\(block,key,raw,descriptors\)/);
 assert.match(handler,/descriptors\.push\(\{suffix:"slot_"\+index,stack\}\)/);
 assert.match(handler,/enqueueContainerDropBatch\(block,key,raw,descriptors\)/);
 assert.ok(runtime.indexOf("saveWorldDropJournal(world,next)")<runtime.indexOf("writeWorldState(key,null)",runtime.indexOf("function enqueueContainerDropBatch")));
});

test("container interactions are serialized and block drops use persistent recovery tags",()=>{
 assert.match(runtime,/const containerInteractionLocks=new Map\(\)/);
 assert.match(runtime,/runContainerInteraction\(largeVesselKey\(block\),player/);
 assert.match(runtime,/runContainerInteraction\(barrelKey\(block\),player/);
 assert.match(runtime,/runContainerInteraction\(key,player,\(\)=>smallVesselUseUnlocked/);
 assert.match(runtime,/function runContainerDropRecoveryWorker\(\)/);
 assert.match(runtime,/entity\.addTag\(token\)/);
 assert.match(runtime,/function dropBatchId\(raw,key\)/);
 assert.match(runtime,/barrel drop journal could not be saved/);
});
test("food-container registry repairs invalid persisted coordinates",()=>{
 assert.match(runtime,/normalizedLocation=\{x:location\.x,y:location\.y,z:location\.z\}/);
 assert.match(runtime,/trackedFoodContainersDirty=repaired/);
 assert.match(runtime,/if\(repaired\)saveTrackedFoodContainers\(\)/);
});

test("container forms abort if the backing block is broken while a form is open",()=>{
 assert.match(runtime,/block\.typeId!=="tfc:large_vessel"\).*大型壺が破壊されたため操作を中止しました/);
 assert.match(runtime,/block\.typeId!=="tfc:barrel"\).*樽が破壊されたため操作を中止しました/);
});

test("large vessel extraction restores freshness and barrel-treatment lore to the returned ItemStack",()=>{
 const start=runtime.indexOf("const stack=new ItemStack(removed.item.id,removed.item.amount);",runtime.indexOf("function largeVesselInteractUnlocked"));
 const end=runtime.indexOf("player.sendMessage",start);
 const extraction=runtime.slice(start,end);
 assert.match(extraction,/writeStackFreshness\(removed\.item\.lore\?\?\[\],removed\.item\.freshness\?\?100,system\.currentTick\)/);
 assert.match(extraction,/stack\.setLore\(lore\)/);
 assert.ok(extraction.indexOf("writeStackFreshness")<extraction.indexOf("stack.setLore"));
});

test("large vessel refreshes source food freshness at current tick before storage",()=>{
 const helper=runtime.slice(runtime.indexOf("function refreshFoodStackForVessel"),runtime.indexOf("\nfunction largeVesselKey"));
 const insertion=runtime.slice(runtime.indexOf("if(response.selection===0)",runtime.indexOf("async function largeVesselInteractUnlocked")),runtime.indexOf("if(response.selection===1)",runtime.indexOf("async function largeVesselInteractUnlocked")));
 assert.match(helper,/advanceStackFreshness\(lore,system\.currentTick/);
 assert.match(helper,/temperatureC:temperatureAt\(dimension,location\)/);
 assert.match(helper,/stack\.setLore\(result\.lore\);container\.setItem\(slot,stack\)/);
 assert.match(insertion,/refreshFoodStackForVessel\(held,playerInventory,player\.selectedSlotIndex,block\.dimension,block\.location\)/);
 assert.match(insertion,/if\(prepared\.spoiled\)/);
 assert.match(insertion,/lore:prepared\.lore,freshness:prepared\.freshness/);
 assert.ok(insertion.indexOf("refreshFoodStackForVessel")<insertion.indexOf("insertLargeVesselItem"));
});

test("recovery worker persists the journal and restores tagged ItemStacks",()=>{
 assert.match(runtime,/processDropRecoveryBatch\(\{/);
 assert.match(runtime,/findTaggedDrop:entry=>/);
 assert.match(runtime,/spawnTaggedDrop:entry=>/);
 assert.match(runtime,/restoreRecoverableItemStack\(entry\.stack,ItemStack\)/);
 assert.match(runtime,/entity\.addTag\(entry\.token\)/);
 assert.match(runtime,/maxDistance:64/);
});

test("large vessel break snapshots freshness lore before queueing",()=>{
 const start=runtime.indexOf("function dropLargeVesselContents(block){");
 const end=runtime.indexOf("\nfunction vesselSlotLabel",start);
 const handler=runtime.slice(start,end);
 assert.match(handler,/writeStackFreshness\(item\.lore\?\?\[\],item\.freshness\?\?100,system\.currentTick\)/);
 assert.match(handler,/serializeRecoverableItemStack\(descriptor\.stack\)/);
 assert.match(handler,/suffix:"slot_"\+index/);
});

test("large vessel break preserves freshness and food preservation lore on recoverable drops",()=>{
 const start=runtime.indexOf("function dropLargeVesselContents(block)");
 const end=runtime.indexOf("\nfunction vesselSlotLabel",start);
 const handler=runtime.slice(start,end);
 assert.match(handler,/writeStackFreshness\(item\.lore\?\?\[\],item\.freshness\?\?100,system\.currentTick\)/);
 assert.match(handler,/if\(lore\.length\)stack\.setLore\(lore\)/);
 assert.match(handler,/spawnRecoverableDrop\(block,stack,batch\+"_slot_"\+index\)/);
});
