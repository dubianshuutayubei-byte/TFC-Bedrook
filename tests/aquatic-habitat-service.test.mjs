import test from "node:test";
import assert from "node:assert/strict";
import { isWaterBlock, sampleLocalWaterColumn } from "../packs/behavior_pack/scripts/core/aquatic-habitat-service.mjs";

test("water block detection accepts observed liquid blocks and known vanilla water ids",()=>{
 assert.equal(isWaterBlock({typeId:"minecraft:water"}),true);
 assert.equal(isWaterBlock({typeId:"minecraft:flowing_water"}),true);
 assert.equal(isWaterBlock({isLiquid:true,typeId:"tfc:unknown_water"}),true);
 assert.equal(isWaterBlock({typeId:"minecraft:air"}),false);
 assert.equal(isWaterBlock(null),false);
});

test("local aquatic column measures only contiguous observed water",()=>{
 const blocks=new Map();
 for(let y=58;y<=63;y++)blocks.set(y,{typeId:"minecraft:water"});
 const sample=sampleLocalWaterColumn(({y})=>blocks.get(y)??{typeId:"minecraft:stone"},{x:2,y:60,z:4});
 assert.deepEqual({inWater:sample.inWater,depth:sample.depth,surfaceY:sample.surfaceY,bottomY:sample.bottomY},{inWater:true,depth:6,surfaceY:63,bottomY:58});
 assert.equal(sample.sampled,8);
});

test("aquatic column reports no water rather than guessing from biome or coordinates",()=>{
 const sample=sampleLocalWaterColumn(()=>({typeId:"minecraft:air"}),{x:0,y:64,z:0});
 assert.deepEqual(sample,{inWater:false,depth:0,surfaceY:null,bottomY:null,sampled:1});
});

test("sampling is bounded to at most forty blocks in each direction",()=>{
 let calls=0;
 const sample=sampleLocalWaterColumn(()=>{calls++;return{isLiquid:true};},{x:0,y:64,z:0,maxSteps:1000});
 assert.equal(sample.depth,81);
 assert.equal(calls,81);
});
