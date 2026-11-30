import test from "node:test";
import assert from "node:assert/strict";
import { createSmallVesselState, insertSmallVesselItem, removeSmallVesselItem, advanceSmallVesselState, SMALL_VESSEL_CAPACITY } from "../packs/behavior_pack/scripts/core/small-vessel-service.mjs";

test("small vessel stores up to four independent item stacks",()=>{
 let state=createSmallVesselState();
 for(let i=0;i<4;i++){const next=insertSmallVesselItem(state,{id:"tfc:grain",amount:i+1},1000);assert.equal(next.ok,true);state=next.state;}
 assert.equal(state.slots.length,SMALL_VESSEL_CAPACITY);
 assert.equal(insertSmallVesselItem(state,{id:"tfc:grain",amount:1},1000).reason,"full");
});
test("small vessel removes the selected slot without changing other slots",()=>{
 let state=insertSmallVesselItem(createSmallVesselState(),{id:"tfc:fruit",amount:2,lore:["fresh"]},1000).state;
 const removed=removeSmallVesselItem(state,0);
 assert.equal(removed.ok,true);assert.equal(removed.item.id,"tfc:fruit");assert.deepEqual(removed.item.lore,["fresh"]);assert.equal(removed.state.slots[0],null);
});
test("small vessel applies half-rate food preservation",()=>{
 const state=insertSmallVesselItem(createSmallVesselState(),{id:"tfc:raw_meat",amount:1,freshness:100,lastUpdatedMs:1000},1000).state;
 const next=advanceSmallVesselState(state,3601000,{"tfc:raw_meat":10},20);
 assert.equal(next.slots[0].freshness,95);
});
test("small vessel converts expired food to spoiled food",()=>{
 const state=insertSmallVesselItem(createSmallVesselState(),{id:"tfc:raw_meat",amount:1,freshness:1,lastUpdatedMs:1000},1000).state;
 const next=advanceSmallVesselState(state,3601000,{"tfc:raw_meat":10},20);
 assert.equal(next.slots[0].id,"tfc:spoiled_food");
});

test("small vessel retains brined and pickled preservation",()=>{
 const make=(traits)=>insertSmallVesselItem(createSmallVesselState(),{id:"tfc:raw_meat",amount:1,freshness:100,lore:[`§0TFCBARRELTRAITS:${JSON.stringify(traits)}`]},1000).state;
 const plain=advanceSmallVesselState(make([]),3601000,{"tfc:raw_meat":10},20);
 const brined=advanceSmallVesselState(make(["brined"]),3601000,{"tfc:raw_meat":10},20);
 const pickled=advanceSmallVesselState(make(["brined","pickled"]),3601000,{"tfc:raw_meat":10},20);
 assert.ok(brined.slots[0].freshness>plain.slots[0].freshness);
 assert.ok(pickled.slots[0].freshness>brined.slots[0].freshness);
});


test("small vessel freshness clock never regresses when world time moves backwards",()=>{
 const base=insertSmallVesselItem(createSmallVesselState(),{id:"tfc:raw_meat",amount:1,freshness:100,lastUpdatedMs:1000},1000).state;
 const advanced=advanceSmallVesselState(base,3601000,{"tfc:raw_meat":10},20);
 const rollback=advanceSmallVesselState(advanced,1801000,{"tfc:raw_meat":10},20);
 assert.equal(rollback.slots[0].freshness,95);
 assert.equal(rollback.slots[0].lastUpdatedMs,3601000);
});
