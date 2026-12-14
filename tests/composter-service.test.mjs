import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
const root=join(fileURLToPath(new URL(".",import.meta.url)),"..");
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
import {
  addCompostInput, advanceComposterState, calculateComposterReadyTicks,
  classifyCompostInput, createComposterState, extractComposterOutput, getComposterStage
} from "../packs/behavior_pack/scripts/core/composter-service.mjs";

test("compost input tiers follow TFC and brown inputs take precedence",()=>{
  assert.deepEqual(classifyCompostInput("minecraft:oak_leaves"),{type:"brown",amount:1});
  assert.deepEqual(classifyCompostInput("tfc:grain"),{type:"green",amount:2});
  assert.deepEqual(classifyCompostInput("tfc:vegetable"),{type:"green",amount:4});
  assert.deepEqual(classifyCompostInput("tfc:wood_ash"),{type:"brown",amount:2});
  assert.deepEqual(classifyCompostInput("minecraft:bone_meal"),{type:"poison",amount:0});
  assert.deepEqual(classifyCompostInput("minecraft:pale_oak_leaves"),{type:"brown",amount:1});
  assert.deepEqual(classifyCompostInput("minecraft:flowering_azalea_leaves"),{type:"brown",amount:1});
  assert.deepEqual(classifyCompostInput("minecraft:hanging_roots"),{type:"brown",amount:1});
  assert.deepEqual(classifyCompostInput("tfc:smoked_meat"),{type:"poison",amount:0});
  assert.deepEqual(classifyCompostInput("minecraft:beef"),{type:"poison",amount:0});
});

test("compost amounts cap at sixteen and stages reflect fill level",()=>{
  let state=createComposterState({lastUpdateTick:100});
  for(let i=0;i<5;i++)state=addCompostInput(state,"tfc:vegetable").state;
  assert.equal(state.green,16);
  assert.equal(getComposterStage(state),4);
  for(let i=0;i<16;i++)state=addCompostInput(state,"minecraft:oak_leaves").state;
  assert.equal(state.brown,16);
  assert.equal(getComposterStage(state),8);
});

test("poisoned compost is rotten and produces rotten compost only from balanced inputs",()=>{
  let state=createComposterState({green:12,brown:8,lastUpdateTick:1});
  state=addCompostInput(state,"minecraft:bone_meal").state;
  assert.equal(state.rotten,true);
  const output=extractComposterOutput(state);
  assert.equal(output.itemId,"tfc:rotten_compost");
  assert.equal(output.amount,2);
  assert.equal(output.state.green,0);
  const rottenGreen=addCompostInput(state,"tfc:vegetable",{nowTick:50});
  assert.equal(rottenGreen.accepted,true);
  assert.equal(rottenGreen.state.rotten,true);
  assert.equal(rottenGreen.state.green,16);
  assert.equal(addCompostInput(rottenGreen.state,"minecraft:bone_meal").accepted,false);
});

test("rotten composters still accept green and brown matter but reject more poison",()=>{
  let state=createComposterState({green:8,brown:8});
  state=addCompostInput(state,"minecraft:bone").state;
  const green=addCompostInput(state,"tfc:vegetable",{nowTick:500});
  assert.equal(green.accepted,true);
  assert.equal(green.state.rotten,true);
  assert.equal(green.state.green,12);
  assert.equal(green.state.lastUpdateTick,500);
  const brown=addCompostInput(green.state,"minecraft:oak_leaves",{nowTick:600});
  assert.equal(brown.accepted,true);
  assert.equal(brown.state.rotten,true);
  assert.equal(brown.state.brown,9);
  assert.equal(brown.state.lastUpdateTick,600);
  const poison=addCompostInput(brown.state,"minecraft:bone_meal",{nowTick:700});
  assert.equal(poison.accepted,false);
  assert.equal(poison.reason,"rotten");
  assert.deepEqual(poison.state,brown.state);
});

test("compost maturation uses TFC rainfall and adjacent composter modifiers",()=>{
  assert.equal(calculateComposterReadyTicks({averageRainfallMm:150}),240000);
  assert.equal(calculateComposterReadyTicks({averageRainfallMm:100}),480000);
  assert.equal(calculateComposterReadyTicks({averageRainfallMm:400}),480000);
  assert.equal(calculateComposterReadyTicks({averageRainfallMm:250,adjacentComposters:1}),252000);
  const full=createComposterState({green:16,brown:16,lastUpdateTick:100});
  assert.equal(advanceComposterState(full,{nowTick:240099,averageRainfallMm:250}).ready,false);
  assert.equal(advanceComposterState(full,{nowTick:240100,averageRainfallMm:250}).ready,true);
  assert.equal(extractComposterOutput({...full,ready:true}).itemId,"tfc:compost");
});

test("compost tiers only expose items present in the Bedrock registry",()=>{
  assert.deepEqual(classifyCompostInput("tfc:alfalfa"),{type:"green",amount:1});
  assert.deepEqual(classifyCompostInput("tfc:grain"),{type:"green",amount:2});
  assert.deepEqual(classifyCompostInput("tfc:fruit"),{type:"green",amount:4});
  assert.deepEqual(classifyCompostInput("tfc:canola"),{type:"brown",amount:1});
  assert.deepEqual(classifyCompostInput("tfc:wood_ash"),{type:"brown",amount:2});
  assert.deepEqual(classifyCompostInput("tfc:jute_fiber"),{type:"brown",amount:4});
  assert.deepEqual(classifyCompostInput("tfc:red_bell_pepper"),{type:"green",amount:4});
  assert.deepEqual(classifyCompostInput("tfc:flower_cutting"),{type:"none",amount:0});
});

test("every crop harvest product matches its compost category, with papyrus excluded",()=>{
  for(const [crop,profile] of Object.entries(CROP_PROFILES)){
    const result=classifyCompostInput(profile.harvest);
    if(crop==="papyrus")assert.deepEqual(result,{type:"none",amount:0},crop);
    else assert.notEqual(result.type,"none",crop+" harvest must be compostable");
  }
});

test("sugarcane harvest follows the official TFC vegetable compost tier",()=>{
  assert.deepEqual(classifyCompostInput("tfc:sugarcane"),{type:"green",amount:4});
});

test("all registered grain crops use the medium green tier",()=>{
  for(const id of ["tfc:grain","tfc:maize","tfc:barley","tfc:oat","tfc:rye","tfc:rice"]){
    assert.deepEqual(classifyCompostInput(id),{type:"green",amount:2},id);
  }
});

test("registered vegetables and fruits use the high green tier",()=>{
  for(const id of ["tfc:vegetable","tfc:fruit","tfc:beet","tfc:cabbage","tfc:carrot","tfc:garlic","tfc:onion","tfc:squash","tfc:potato","tfc:lentils","tfc:soybean","tfc:peanuts","tfc:cassava","tfc:green_beans","tfc:pumpkin","tfc:melon","tfc:tomato","tfc:green_bell_pepper","tfc:red_bell_pepper","tfc:yellow_bell_pepper","tfc:radish"]){
    assert.deepEqual(classifyCompostInput(id),{type:"green",amount:4},id);
  }
});

test("rotten high-tier plant matter contributes two units instead of four",()=>{
  assert.deepEqual(classifyCompostInput("tfc:fruit",{itemRotten:true}),{type:"green",amount:2});
  assert.deepEqual(classifyCompostInput("tfc:jute_fiber",{itemRotten:true}),{type:"brown",amount:2});
  assert.deepEqual(classifyCompostInput("tfc:alfalfa",{itemRotten:true}),{type:"green",amount:1});
});

test("compost poisoning uses meat and bone inputs and cannot be reversed",()=>{
  for(const id of ["minecraft:bone","minecraft:bone_meal","minecraft:bone_block","tfc:raw_meat","tfc:cooked_meat","tfc:dried_meat","tfc:salted_meat","tfc:smoked_meat"]){
    assert.deepEqual(classifyCompostInput(id),{type:"poison",amount:0});
  }
});

test("compost input clamps an overflowing tier to the remaining capacity",()=>{
 const state=createComposterState({green:14,brown:0});
 const result=addCompostInput(state,"tfc:vegetable",{nowTick:500});
 assert.equal(result.accepted,true);
 assert.equal(result.reason,"added");
 assert.equal(result.state.green,16);
 assert.equal(result.state.lastUpdateTick,500);
 const medium=addCompostInput(createComposterState({green:15,brown:0}),"tfc:grain",{nowTick:600});
 assert.equal(medium.accepted,true);
 assert.equal(medium.state.green,16);
 const full=addCompostInput(result.state,"tfc:vegetable",{nowTick:700});
 assert.equal(full.accepted,false);
 assert.equal(full.reason,"full");
 assert.deepEqual(full.state,result.state);
});
test("ready state requires both material channels to be full",()=>{
 assert.equal(createComposterState({green:16,brown:15,ready:true}).ready,false);
 assert.equal(createComposterState({green:16,brown:16,ready:true}).ready,true);
});
test("compost becomes ready exactly at the required maturation tick",()=>{
 const full=createComposterState({green:16,brown:16,lastUpdateTick:100});
 assert.equal(advanceComposterState(full,{nowTick:240099,averageRainfallMm:250}).ready,false);
 assert.equal(advanceComposterState(full,{nowTick:240100,averageRainfallMm:250}).ready,true);
});


test("composter maturation does not advance when the world clock moves backwards",()=>{
 const full=createComposterState({green:16,brown:16,lastUpdateTick:500000});
 const rolledBack=advanceComposterState(full,{nowTick:1000,averageRainfallMm:250});
 assert.deepEqual(rolledBack,full);
 assert.equal(advanceComposterState(full,{nowTick:739999,averageRainfallMm:250}).ready,false);
 assert.equal(advanceComposterState(full,{nowTick:740000,averageRainfallMm:250}).ready,true);
});

test("every TFC compost input tier has a real registered Bedrock item",()=>{
 const ids=[
  "tfc:alfalfa","tfc:grain","tfc:maize","tfc:barley","tfc:oat","tfc:rye","tfc:rice",
  "tfc:vegetable","tfc:fruit","tfc:beet","tfc:cabbage","tfc:carrot","tfc:garlic","tfc:onion",
  "tfc:squash","tfc:potato","tfc:lentils","tfc:soybean","tfc:peanuts","tfc:cassava",
  "tfc:green_beans","tfc:pumpkin","tfc:melon","tfc:tomato","tfc:green_bell_pepper",
  "tfc:red_bell_pepper","tfc:yellow_bell_pepper","tfc:radish","tfc:sugarcane",
  "tfc:canola","tfc:wood_ash","tfc:jute","tfc:jute_fiber"
 ];
 for(const id of ids){
  const file=join(root,"packs","behavior_pack","items",id.slice(4).replaceAll("/","_")+".json");
  const item=JSON.parse(readFileSync(file,"utf8"));
  assert.equal(item["minecraft:item"].description.identifier,id,id);
 }
});


test("composter and fruit-plant climate prefer persisted regional TFC rainfall",()=>{
 const runtime=readFileSync(join(root,"packs","behavior_pack","scripts","gameplay-runtime.js"),"utf8");
 assert.match(runtime,/function regionalRainfallNearBlock\(block\)/);
 assert.match(runtime,/Number\.isFinite\(saved\?\.annualRainfallMm\)/);
 assert.match(runtime,/regionalRainfallMm\?\?composterBiomeRainfallFallbackMm\(biomeId\)/);
 assert.match(runtime,/rainfallSource:regionalRainfallMm===null\?"biome_fallback":"regional_soil_climate"/);
 assert.match(runtime,/calculateTfcSeasonalRainfallFactor\(/);
 assert.match(runtime,/calculateTfcRainHydration\(saved\.annualRainfallMm\*seasonalFactor\)/);
 assert.match(runtime,/if\(hydration===null\).*composterBiomeRainfallFallbackMm\(biomeId\)/s);
});
