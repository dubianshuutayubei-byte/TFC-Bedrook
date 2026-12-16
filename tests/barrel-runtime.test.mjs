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
 assert.match(runtime,/const before=count\(player,stack\.typeId\)/);
 assert.match(runtime,/if\(added>0\)take\(player,stack\.typeId,added\)/);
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

test("barrel food that reaches zero freshness becomes spoiled food in persistent state",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 const start=runtime.indexOf("function advanceBarrelFoodFreshness(state,block,nowTick)");
 const end=runtime.indexOf("\nfunction ",start+10);
 const section=runtime.slice(start,end);
 assert.ok(section.includes("if(result.food.spoiled)"));
 assert.ok(section.includes('item.id="tfc:spoiled_food"'));
 assert.ok(section.includes("item.traits=[]"));
 assert.ok(section.includes("item.freshness=100"));
 const spoiledAt=section.indexOf('item.id="tfc:spoiled_food"');
 assert.ok(spoiledAt>=0&&section.indexOf("item.freshnessTick=nowTick",spoiledAt)>spoiledAt);
});


test("barrel insertion advances held food freshness before storing its timestamp",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 const start=runtime.indexOf("if(response.selection===0){",runtime.indexOf("async function barrelInteractUnlocked"));
 const end=runtime.indexOf("if(response.selection===1){",start);
 const section=runtime.slice(start,end);
 assert.ok(section.includes("advanceStackFreshness(lore,now"));
 assert.ok(section.includes("if(heldFreshness?.food.spoiled)"));
 assert.ok(section.includes("freshness:heldFreshness?.food.freshness??readStackFreshness(lore).freshness"));
 assert.ok(section.includes("freshnessTick:now"));
});
