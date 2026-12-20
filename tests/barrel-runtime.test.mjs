import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve,dirname,join } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const read=p=>JSON.parse(readFileSync(join(root,p),"utf8"));
test("barrel block registers interaction and persistent processing tick",()=>{
 const block=read("packs/behavior_pack/blocks/barrel.json")["minecraft:block"];
 assert.equal(block.description.identifier,"tfc:barrel");
 assert.deepEqual(block.components["minecraft:tick"].interval_range,[200,200]);
 assert.deepEqual(block.components["tfc:barrel_tick"],{});
 assert.deepEqual(block.components["tfc:barrel_interaction"],{});
});
test("barrel runtime exposes item, fluid, seal, process and output actions",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.match(runtime,/async function barrelInteract\(player,block\)/);
 assert.match(runtime,/function barrelTick\(block\)/);
 assert.match(runtime,/removeBarrelItem\(state\)/);
 assert.match(runtime,/world\.getAbsoluteTime\(\)/);
 assert.match(runtime,/tfc:barrel_interaction/);
 assert.match(runtime,/tfc:barrel_tick/);
 assert.match(runtime,/collectBarrelFluid/);
 assert.match(runtime,/tfc:barrel_tick/);
 assert.match(runtime,/ModalFormData/);
 assert.match(runtime,/tfc:salt_water_vessel/);
 assert.match(runtime,/tfc:salt_water/);
 assert.match(runtime,/tfc:milk_bottle/);
 assert.match(runtime,/tfc:milk_vinegar/);
 assert.match(runtime,/tfc:tannin_vessel/);
 assert.match(runtime,/tfc:tannin/);
 assert.match(runtime,/9:1/);
});
test("barrel preservation vessels and cheese are registered and localized",()=>{
 const lang=readFileSync(join(root,"packs/resource_pack/texts/ja_JP.lang"),"utf8");
 for(const id of ["vinegar_vessel","curdled_milk_vessel","milk_vinegar_vessel","salt_water_vessel","tannin_vessel","jute_fiber","soaked_papyrus_strip","cheese"]) {
  const item=read("packs/behavior_pack/items/"+id+".json")["minecraft:item"];
  assert.equal(item.description.identifier,"tfc:"+id);
  assert.ok(lang.includes("item.tfc:"+id+".name="));
 }
 assert.ok(lang.includes("tile.tfc:barrel.name="));
});

test("barrel output, input and fluid collection restore state when delivery fails",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.match(runtime,/function deliverBarrelStack\(player,stack\)/);
 const start=runtime.indexOf("function deliverBarrelStack");
 const end=runtime.indexOf("\nasync function barrelInteractUnlocked",start);
 const delivery=runtime.slice(start,end);
 assert.match(delivery,/for\(let slot=0;slot<container\.size;slot\+\+\)/);
 assert.match(delivery,/if\(current\)continue/);
 assert.match(delivery,/container\.setItem\(slot,stack\)/);
 assert.doesNotMatch(delivery,/container\.addItem\(stack\)/);
 assert.match(delivery,/player\.dimension\.spawnItem\(stack,player\.location\)/);
 assert.match(runtime,/if\(!deliverBarrelStack\(player,stack\)\)\{writeWorldState\(key,state\)/);
 assert.match(runtime,/if\(!deliverBarrelStack\(player,vessel\)\)\{writeWorldState\(key,state\)/);
});

test("barrel-stored food freshness advances even when no processing job is active",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.match(runtime,/function advanceBarrelFoodFreshness\(state,block,nowTick\)/);
 assert.match(runtime,/for\(const item of \[state\.item,state\.output\]\)/);
 assert.match(runtime,/item\.freshnessTick=nowTick/);
 assert.match(runtime,/baseDecayPerHour:FOOD_DECAY_PROFILES\[item\.id\]\*\(state\.sealed\?0\.5:1\)/);
 assert.match(runtime,/const freshnessChanged=advanceBarrelFoodFreshness/);
 assert.match(runtime,/if\(freshnessChanged\|\|next\.job!==state\.job\)writeWorldState\(key,next\)/);
});

test("barrel item merge reconciles freshness by amount and retains the newest clock",async()=>{
 const {addBarrelItem}=await import("../packs/behavior_pack/scripts/core/barrel-service.mjs");
 const result=addBarrelItem({item:{id:"tfc:fruit",amount:3,freshness:90,freshnessTick:120}},
  {id:"tfc:fruit",amount:1,freshness:50,freshnessTick:240});
 assert.equal(result.ok,true);
 assert.equal(result.state.item.amount,4);
 assert.equal(result.state.item.freshness,80);
 assert.equal(result.state.item.freshnessTick,240);
});

test("barrel break queues item, output and fluid snapshots as one durable batch",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 const start=runtime.indexOf("function dropBarrelContents(block){");
 const end=runtime.indexOf("\nasync function station",start);
 const handler=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(handler,/descriptors\.push\(\{suffix,stack\}\)/);
 assert.match(handler,/descriptors\.push\(\{suffix:"fluid",stack:vessel\}\)/);
 assert.match(handler,/enqueueContainerDropBatch\(block,key,raw,descriptors\)/);
});
test("barrel recovery no longer depends on a nearby-only synchronous spawn handler",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.match(runtime,/loadWorldDropJournal\(world\)/);
 assert.match(runtime,/saveWorldDropJournal\(world,next\)/);
 assert.match(runtime,/maxDistance:64/);
 assert.doesNotMatch(runtime,/function spawnRecoverableDrop\(block,stack,token\)/);
});

test("barrel recovery defers query failures and does not automatically duplicate uncertain drops",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.match(runtime,/recovery entity lookup deferred/);
 const worker=readFileSync(join(root,"packs/behavior_pack/scripts/core/drop-recovery-worker.mjs"),"utf8");
 assert.match(worker,/uncertain_spawn_result/);
 assert.match(worker,/uncertain_no_retry/);
});

test("barrel break refuses malformed, unmapped-fluid and active-job state",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.match(runtime,/raw\?\.item&&!state\.item/);
 assert.match(runtime,/raw\?\.output&&!state\.output/);
 assert.match(runtime,/state\.fluidAmount>0&&!barrelFluidVesselFor\(state\.fluidId\)/);
 assert.match(runtime,/\|\|state\.job/);
 assert.match(runtime,/barrel contains unrecognized or active saved state; refusing to clear/);
});
