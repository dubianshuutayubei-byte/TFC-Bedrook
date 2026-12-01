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

import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
import { classifyCompostInput } from "../packs/behavior_pack/scripts/core/composter-service.mjs";

test("every crop harvest uses its matching TFC compost tier or remains explicitly non-compostable",()=>{
  const expected={
    wheat:["green",2],maize:["green",2],barley:["green",2],oat:["green",2],rye:["green",2],rice:["green",2],
    potato:["green",4],beet:["green",4],cabbage:["green",4],carrot:["green",4],garlic:["green",4],onion:["green",4],
    squash:["green",4],lentils:["green",4],soybean:["green",4],peanuts:["green",4],cassava:["green",4],
    green_beans:["green",4],pumpkin:["green",4],melon:["green",4],tomato:["green",4],red_bell_pepper:["green",4],
    yellow_bell_pepper:["green",4],radish:["green",4],alfalfa:["green",1],canola:["brown",1],jute:["brown",2],
    sugarcane:["green",4],papyrus:["none",0]
  };
  assert.deepEqual(Object.keys(CROP_PROFILES).sort(),Object.keys(expected).sort());
  for(const [crop,profile] of Object.entries(CROP_PROFILES)){
    const [type,amount]=expected[crop];
    assert.deepEqual(classifyCompostInput(profile.harvest),{type,amount},crop+" harvest compost tier");
  }
});
