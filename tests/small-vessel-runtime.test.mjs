import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const runtime = read("../packs/behavior_pack/scripts/gameplay-runtime.js");
const item = JSON.parse(read("../packs/behavior_pack/items/small_vessel.json"))["minecraft:item"];
test("small vessel is an unstackable item with a registered use component",()=>{
 assert.equal(item.description.identifier,"tfc:small_vessel");
 assert.equal(item.components["minecraft:max_stack_size"],1);
 assert.ok(item.components["tfc:small_vessel_use"]);
 assert.match(runtime,/registerCustomComponent\("tfc:small_vessel_use"/);
});
test("small vessel contents are stored on the item and exposed through a four-slot UI",()=>{
 assert.match(runtime,/SMALL_VESSEL_CONTENTS_KEY/);
 assert.match(runtime,/setDynamicProperty\(SMALL_VESSEL_CONTENTS_KEY/);
 assert.match(runtime,/insertSmallVesselItem/);
 assert.match(runtime,/removeSmallVesselItem/);
 assert.match(runtime,/小型食品壺: 5個/);
 assert.match(runtime,/!FOOD_DECAY_PROFILES\[item\.typeId\]&&item\.typeId!=="tfc:spoiled_food"/);
 assert.match(runtime,/容量: .* \/ 4/);
});

test("small vessel extraction saves removal before rollback-safe delivery",()=>{
 assert.match(runtime,/if\(!writeSmallVesselState\(player,vesselSlot,removed\.state\)\)/);
 assert.match(runtime,/if\(!deliverBarrelStack\(player,stack\)\)\{/);
 assert.match(runtime,/small vessel extraction rollback failed/);
 assert.doesNotMatch(runtime,/const rest=container\.addItem\(stack\);\s*if\(rest\)player\.dimension\.spawnItem\(rest,player\.location\);/);
});

test("small vessel insertion restores stored state if source inventory removal fails",()=>{
 assert.match(runtime,/container\.setItem\(chosen\.index,undefined\)/);
 assert.match(runtime,/if\(container\.getItem\(chosen\.index\)\)/);
 assert.match(runtime,/small vessel insertion rollback failed/);
 assert.match(runtime,/small vessel source removal failed/);
 assert.ok(runtime.indexOf("writeSmallVesselState(player,vesselSlot,inserted.state)")<runtime.indexOf("container.setItem(chosen.index,undefined)"));
});

test("small vessel extraction restores freshness and barrel-treatment lore to the returned ItemStack",()=>{
 const start=runtime.indexOf("const stack=new ItemStack(removed.item.id,removed.item.amount);",runtime.indexOf("async function smallVesselUseUnlocked"));
 const end=runtime.indexOf("if(!writeSmallVesselState(player,vesselSlot,removed.state))",start);
 const extraction=runtime.slice(start,end);
 assert.match(extraction,/writeStackFreshness\(removed\.item\.lore\?\?\[\],removed\.item\.freshness\?\?100,system\.currentTick\)/);
 assert.match(extraction,/stack\.setLore\(lore\)/);
 assert.ok(extraction.indexOf("writeStackFreshness")<extraction.indexOf("stack.setLore"));
});

test("small vessel refreshes source food freshness at current tick before storage",()=>{
 const helper=runtime.slice(runtime.indexOf("function refreshFoodStackForVessel"),runtime.indexOf("\nfunction largeVesselKey"));
 const insertion=runtime.slice(runtime.indexOf("const chosen=candidates[choice.selection]"),runtime.indexOf("player.sendMessage(\"§a小型壺に収納しました。\"",runtime.indexOf("const chosen=candidates[choice.selection]")));
 assert.match(helper,/advanceStackFreshness\(lore,system\.currentTick/);
 assert.match(insertion,/refreshFoodStackForVessel\(held,container,chosen\.index,player\.dimension,player\.location\)/);
 assert.match(insertion,/if\(prepared\.spoiled\)/);
 assert.match(insertion,/lore:prepared\.lore,freshness:prepared\.freshness/);
 assert.ok(insertion.indexOf("refreshFoodStackForVessel")<insertion.indexOf("insertSmallVesselItem"));
});
