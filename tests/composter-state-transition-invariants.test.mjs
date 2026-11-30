import test from "node:test";
import assert from "node:assert/strict";
import {
  addCompostInput,
  createComposterState,
  extractComposterOutput
} from "../packs/behavior_pack/scripts/core/composter-service.mjs";

test("accepted green and brown inputs reset the TFC maturation clock independently",()=>{
  const initial=createComposterState({green:4,brown:6,lastUpdateTick:1000});
  const green=addCompostInput(initial,"tfc:grain",{nowTick:2500});
  assert.equal(green.accepted,true);
  assert.equal(green.state.green,6);
  assert.equal(green.state.brown,6);
  assert.equal(green.state.lastUpdateTick,2500);
  assert.equal(green.state.ready,false);

  const brown=addCompostInput(green.state,"tfc:wood_ash",{nowTick:4000});
  assert.equal(brown.accepted,true);
  assert.equal(brown.state.green,6);
  assert.equal(brown.state.brown,8);
  assert.equal(brown.state.lastUpdateTick,4000);
});

test("unsupported and over-capacity inputs leave every composter field unchanged",()=>{
  const state=createComposterState({green:14,brown:8,lastUpdateTick:7000});
  const unsupported=addCompostInput(state,"tfc:unknown_plant",{nowTick:9000});
  const overflow=addCompostInput(state,"tfc:vegetable",{nowTick:9000});
  assert.equal(unsupported.accepted,false);
  assert.equal(unsupported.reason,"unsupported");
  assert.equal(overflow.accepted,false);
  assert.equal(overflow.reason,"full");
  assert.deepEqual(unsupported.state,state);
  assert.deepEqual(overflow.state,state);
});

test("poison input rots compost without changing its material amounts or maturation timestamp",()=>{
  const state=createComposterState({green:12,brown:8,lastUpdateTick:12345});
  const result=addCompostInput(state,"minecraft:bone_meal",{nowTick:99999});
  assert.equal(result.accepted,true);
  assert.equal(result.reason,"poison");
  assert.equal(result.state.rotten,true);
  assert.equal(result.state.ready,false);
  assert.equal(result.state.green,12);
  assert.equal(result.state.brown,8);
  assert.equal(result.state.lastUpdateTick,12345);
});

test("rotten compost extraction yields only the balanced fraction and always resets the container",()=>{
  const state=createComposterState({green:15,brown:9,lastUpdateTick:50,rotten:true});
  const output=extractComposterOutput(state);
  assert.deepEqual({itemId:output.itemId,amount:output.amount},{itemId:"tfc:rotten_compost",amount:2});
  assert.deepEqual(output.state,createComposterState());
});

test("incomplete healthy compost cannot be extracted as either compost product",()=>{
  const output=extractComposterOutput(createComposterState({green:16,brown:12,lastUpdateTick:50}));
  assert.equal(output.itemId,null);
  assert.equal(output.amount,0);
  assert.deepEqual(output.state,createComposterState());
});
