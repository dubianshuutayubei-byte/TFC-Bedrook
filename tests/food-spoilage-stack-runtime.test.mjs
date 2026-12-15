import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const ui=readFileSync(join(root,"packs/behavior_pack/scripts/ui/main-menu.js"),"utf8");
const barrel=readFileSync(join(root,"packs/behavior_pack/scripts/core/barrel-service.mjs"),"utf8");
test("runtime decays each food stack and persists freshness in its lore",()=>{
 assert.match(runtime,/import \{ readStackFreshness, advanceStackFreshness(?:, writeStackFreshness)? \}/);
 assert.match(runtime,/function tickFoodFreshness\(player,nowTick\)/);
 assert.match(runtime,/advanceStackFreshness\(lore,nowTick,\{temperatureC,baseDecayPerHour:baseDecayPerHour\*\(sealed\?0\.5:1\)\}\)/);
 assert.match(runtime,/stack\.setLore\(result\.lore\);container\.setItem\(slot,stack\)/);
 assert.match(runtime,/new ItemStack\("tfc:spoiled_food",stack\.amount\)/);
});
test("food consumption reads the consumed stack freshness",()=>{
 assert.match(runtime,/function food\(event,params\)/);
 assert.match(runtime,/readStackFreshness\(event\.itemStack\?\.getLore\?\.\(\)\?\?\[\]\)/);
 assert.match(runtime,/onConsume:\(a,p\)=>food\(a,p\.params\?\?\{\}\)/);
});
test("player status UI displays inventory stack freshness rather than player-level food IDs",()=>{
 assert.match(ui,/readStackFreshness\(stack\.getLore\(\)\)/);
 assert.match(ui,/Math\.min\(\.\.\.values\)/);
 assert.doesNotMatch(ui,/FOOD_FRESHNESS_KEY/);
});

test("newly created food outputs start with full freshness and a concrete origin tick",()=>{
 const start=runtime.indexOf("function createOutputStack(id,amount=1)");
 const end=runtime.indexOf("\nfunction tickMetalHeat",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start,"food output stack factory exists");
 assert.match(section,/hasOwnProperty\.call\(FOOD_DECAY_PROFILES,id\)/);
 assert.match(section,/writeStackFreshness\(stack\.getLore\(\),100,system\.currentTick\)/);
 assert.ok(runtime.indexOf("const FOOD_DECAY_PROFILES=")<start,"food decay profiles are initialized before output factory");
});

test("crop harvest delivery uses the freshness-aware output stack factory for new slots",()=>{
 const start=runtime.indexOf("function giveCropOutputs(player,outputs)");
 const end=runtime.indexOf("\\nfunction fillWaterVessel",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start,"crop harvest delivery helper exists");
 assert.match(section,/container\\.setItem\\(index,createOutputStack\\(operation\\.id,operation\\.amount\\)\\)/);
 assert.doesNotMatch(section,/container\\.setItem\\(index,new ItemStack\\(operation\\.id,operation\\.amount\\)\\)/);
});

test("sugarcane used by the fresh-sugar barrel recipe participates in food decay",()=>{
 assert.match(barrel,/id:"tfc:sugar",inputType:"tfc:sugarcane"[\\s\\S]*?requiresFresh:true/);
 assert.match(runtime,/"tfc:sugarcane":0\\.11/);
});
