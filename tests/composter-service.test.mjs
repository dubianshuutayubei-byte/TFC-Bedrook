import test from "node:test";
import assert from "node:assert/strict";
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
});

test("compost maturation uses TFC rainfall and adjacent composter modifiers",()=>{
  assert.equal(calculateComposterReadyTicks({averageRainfallMm:150}),240000);
  assert.equal(calculateComposterReadyTicks({averageRainfallMm:100}),480000);
  assert.equal(calculateComposterReadyTicks({averageRainfallMm:400}),480000);
  assert.equal(calculateComposterReadyTicks({averageRainfallMm:250,adjacentComposters:1}),252000);
  const full=createComposterState({green:16,brown:16,lastUpdateTick:100});
  assert.equal(advanceComposterState(full,{nowTick:240100,averageRainfallMm:250}).ready,false);
  assert.equal(advanceComposterState(full,{nowTick:240101,averageRainfallMm:250}).ready,true);
  assert.equal(extractComposterOutput({...full,ready:true}).itemId,"tfc:compost");
});
