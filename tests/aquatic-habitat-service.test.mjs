import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { isWaterBlock, sampleLocalWaterColumn } from "../packs/behavior_pack/scripts/core/aquatic-habitat-service.mjs";

test("water block detection accepts observed liquid blocks and known vanilla water ids",()=>{
 assert.equal(isWaterBlock({typeId:"minecraft:water"}),true);
 assert.equal(isWaterBlock({typeId:"minecraft:flowing_water"}),true);
 assert.equal(isWaterBlock({isLiquid:true,typeId:"tfc:unknown_water"}),true);
 assert.equal(isWaterBlock({typeId:"minecraft:air"}),false);
 assert.equal(isWaterBlock({typeId:"minecraft:lava",isLiquid:true}),false);
 assert.equal(isWaterBlock({typeId:"minecraft:flowing_lava",isLiquid:true}),false);
 assert.equal(isWaterBlock({typeId:"tfc:spring_water",isLiquid:true}),true);
 assert.equal(isWaterBlock(null),false);
});

test("local aquatic column measures only contiguous observed water",()=>{
 const blocks=new Map();
 for(let y=58;y<=63;y++)blocks.set(y,{typeId:"minecraft:water"});
 const sample=sampleLocalWaterColumn(({y})=>blocks.get(y)??{typeId:"minecraft:stone"},{x:2,y:60,z:4});
 assert.deepEqual({inWater:sample.inWater,depth:sample.depth,surfaceY:sample.surfaceY,bottomY:sample.bottomY},{inWater:true,depth:6,surfaceY:63,bottomY:58});
 assert.equal(sample.sampled,8);
 assert.equal(sample.surfaceKnown,true);
 assert.equal(sample.bottomKnown,true);
 assert.equal(sample.complete,true);
});

test("aquatic column reports no water rather than guessing from biome or coordinates",()=>{
 const sample=sampleLocalWaterColumn(()=>({typeId:"minecraft:air"}),{x:0,y:64,z:0});
 assert.deepEqual(sample,{inWater:false,depth:0,surfaceY:null,bottomY:null,sampled:1,surfaceKnown:true,bottomKnown:true,complete:true});
});

test("sampling is bounded to at most forty blocks in each direction",()=>{
 let calls=0;
 const sample=sampleLocalWaterColumn(()=>{calls++;return{typeId:"minecraft:water",isLiquid:true};},{x:0,y:64,z:0,maxSteps:1000});
 assert.equal(sample.depth,81);
 assert.equal(calls,81);
 assert.equal(sample.complete,false,"a capped sample must not claim the actual water-column boundary");
});

test("failed block reads mark a water column incomplete instead of treating partial depth as exact",()=>{
 let calls=0;
 const sample=sampleLocalWaterColumn(({y})=>{calls++;if(y>60)throw new Error("unloaded");return y>=58?{typeId:"minecraft:water"}:{typeId:"minecraft:stone"};},{x:0,y:60,z:0});
 assert.equal(sample.inWater,true);
 assert.equal(sample.surfaceKnown,false);
 assert.equal(sample.bottomKnown,true);
 assert.equal(sample.complete,false);
});

test("unavailable center and neighbor blocks remain unknown, not dry land or a measured boundary",()=>{
 const center=sampleLocalWaterColumn(()=>undefined,{x:0,y:64,z:0});
 assert.equal(center.complete,false);
 assert.equal(center.surfaceKnown,false);
 const neighbor=sampleLocalWaterColumn(({y})=>y===64?{typeId:"minecraft:water"}:undefined,{x:0,y:64,z:0});
 assert.equal(neighbor.inWater,true);
 assert.equal(neighbor.complete,false);
 assert.equal(neighbor.surfaceKnown,false);
 assert.equal(neighbor.bottomKnown,false);
});


test("natural aquatic spawn validation rejects only measured dry placement and never treats lava as water",()=>{
 const runtime=readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js",import.meta.url),"utf8");
 assert.match(runtime,/import \{ isWaterBlock, sampleLocalWaterColumn \}/);
 assert.match(runtime,/aquaticColumn\.inWater\?true:aquaticColumn\.complete\?false:null/);
 assert.match(runtime,/official\.placement==="in_water"&&environment\.inWater===false/);
 assert.doesNotMatch(runtime,/official\.placement==="in_water"&&environment\.inWater!==true/);
});
