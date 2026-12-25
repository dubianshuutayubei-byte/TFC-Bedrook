import test from "node:test";
import assert from "node:assert/strict";
import { createNestBoxState, addNestBoxEgg, advanceNestBoxIncubation, takeHatchReadyEggs, takeNestBoxEgg, consumeHatchedNestBoxEgg } from "../packs/behavior_pack/scripts/core/nest-box-service.mjs";

test("nest box stores an egg with its fertility and species",()=>{
  const added=addNestBoxEgg({}, {id:"hen-egg-1",species:"chicken",laidAtDay:12,fertilized:true,hatchDays:8});
  assert.equal(added.added,true);
  assert.deepEqual(added.state.eggs[0],{id:"hen-egg-1",species:"chicken",laidAtDay:12,incubationDays:0,hatchDays:8,fertilized:true,hatchReady:false});
});

test("only fertilized eggs hatch after the configured incubation duration",()=>{
  let state=createNestBoxState({eggs:[
    {id:"fertilized",species:"chicken",fertilized:true,hatchDays:8},
    {id:"unfertilized",species:"chicken",fertilized:false,hatchDays:8}
  ]});
  state=advanceNestBoxIncubation(state,7.5);
  assert.equal(state.eggs[0].hatchReady,false);
  state=advanceNestBoxIncubation(state,0.5);
  const result=takeHatchReadyEggs(state);
  assert.deepEqual(result.hatched.map(egg=>egg.id),["fertilized"]);
  assert.deepEqual(result.state.eggs.map(egg=>egg.id),["unfertilized"]);
});

test("incubation never moves backwards and ready eggs are not advanced again",()=>{
  let state=addNestBoxEgg({}, {id:"egg",fertilized:true,hatchDays:8}).state;
  state=advanceNestBoxIncubation(state,9);
  state=advanceNestBoxIncubation(state,-4);
  assert.equal(state.eggs[0].incubationDays,8);
  assert.equal(state.eggs[0].hatchReady,true);
});

test("duplicate egg identifiers and invalid hatch durations are rejected",()=>{
  const first=addNestBoxEgg({}, {id:"same",fertilized:true});
  assert.equal(addNestBoxEgg(first.state,{id:"same",fertilized:true}).reason,"duplicate_egg_id");
  assert.equal(addNestBoxEgg({}, {id:"bad",hatchDays:0}).reason,"invalid_hatch_duration");
});

test("unfertilized eggs can be collected without changing other eggs",()=>{
  const state=createNestBoxState({eggs:[
    {id:"food",fertilized:false},
    {id:"future",fertilized:true}
  ]});
  const result=takeNestBoxEgg(state,"food");
  assert.equal(result.egg.id,"food");
  assert.deepEqual(result.state.eggs.map(egg=>egg.id),["future"]);
});

test("fertilized eggs cannot be collected as food before or after incubation",()=>{
  const state=createNestBoxState({eggs:[
    {id:"incubating",fertilized:true,hatchReady:false},
    {id:"ready",fertilized:true,hatchReady:true}
  ]});
  const incubating=takeNestBoxEgg(state,"incubating");
  const ready=takeNestBoxEgg(state,"ready");
  assert.equal(incubating.egg,null);
  assert.equal(ready.egg,null);
  assert.deepEqual(incubating.state.eggs.map(egg=>egg.id),["incubating","ready"]);
  assert.deepEqual(ready.state.eggs.map(egg=>egg.id),["incubating","ready"]);
});

test("laid egg identifiers remain recorded after an egg is collected",()=>{
  const first=addNestBoxEgg({}, {id:"durable-token",fertilized:false});
  const collected=takeNestBoxEgg(first.state,"durable-token");
  assert.equal(collected.egg.id,"durable-token");
  const retry=addNestBoxEgg(collected.state,{id:"durable-token",fertilized:false});
  assert.equal(retry.added,false);
  assert.equal(retry.reason,"duplicate_egg_id");
  assert.deepEqual(retry.state.eggs,[]);
  assert.deepEqual(retry.state.laidEggIds,["durable-token"]);
});


test("nest-box history normalizes duplicate IDs and always records active eggs",()=>{
  const state=createNestBoxState({
    eggs:[{id:"active-a"},{id:"active-b"}],
    laidEggIds:["old","old","active-a"]
  });
  assert.deepEqual(state.laidEggIds,["old","active-a","active-b"]);
  assert.equal(addNestBoxEgg(state,{id:"active-a"}).reason,"duplicate_egg_id");
});


test("legacy nest-box saves discard duplicate active egg IDs before incubation or collection",()=>{
  const state=createNestBoxState({eggs:[
    {id:"duplicate",species:"chicken",fertilized:true,hatchDays:8,incubationDays:3},
    {id:"duplicate",species:"duck",fertilized:true,hatchDays:9,incubationDays:7},
    {id:"other",species:"quail",fertilized:false}
  ]});
  assert.deepEqual(state.eggs.map(egg=>egg.id),["duplicate","other"]);
  assert.equal(state.eggs[0].species,"chicken","the first persisted egg record is retained deterministically");
  assert.deepEqual(state.laidEggIds,["duplicate","other"]);
  const advanced=advanceNestBoxIncubation(state,5);
  assert.equal(advanced.eggs[0].hatchReady,true);
  assert.equal(advanced.eggs.length,2);
});


test("hatched fertilized eggs are consumed separately from food collection",()=>{
  const state=createNestBoxState({eggs:[
    {id:"ready",fertilized:true,hatchReady:true},
    {id:"incubating",fertilized:true,hatchReady:false},
    {id:"food",fertilized:false,hatchReady:false}
  ],laidEggIds:["ready","incubating","food"]});
  const result=consumeHatchedNestBoxEgg(state,"ready");
  assert.equal(result.egg.id,"ready");
  assert.deepEqual(result.state.eggs.map(egg=>egg.id),["incubating","food"]);
  assert.deepEqual(result.state.laidEggIds,["ready","incubating","food"]);
  const premature=consumeHatchedNestBoxEgg(result.state,"incubating");
  assert.equal(premature.egg,null);
  assert.deepEqual(premature.state.eggs.map(egg=>egg.id),["incubating","food"]);
  const food=consumeHatchedNestBoxEgg(result.state,"food");
  assert.equal(food.egg,null,"unfertilized food eggs must use the collection path");
});
