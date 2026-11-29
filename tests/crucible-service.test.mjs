import test from "node:test";
import assert from "node:assert/strict";
import { createCrucibleState, addMoltenMetal, resolveCrucibleAlloy, pourCrucible, getCrucibleAmount } from "../packs/behavior_pack/scripts/core/crucible-service.mjs";

const metals={metals:[
 {id:"copper",meltTemperatureC:1080,specificHeatCapacity:1,tier:1},
 {id:"tin",meltTemperatureC:230,specificHeatCapacity:2,tier:1},
 {id:"bronze",meltTemperatureC:950,specificHeatCapacity:1,tier:2}
]};
const alloys={recipes:[{id:"bronze",components:{copper:[0.88,0.92],tin:[0.08,0.12]}}]};

test("crucible starts empty and validates capacity",()=>{
 const state=createCrucibleState(500);
 assert.equal(getCrucibleAmount(state),0);
 assert.throws(()=>createCrucibleState(0),/positive/);
});
test("molten batches are added with heat-capacity weighted temperature",()=>{
 let state=createCrucibleState(500);
 state=addMoltenMetal(state,{metalId:"copper",amountMb:90,temperatureC:1100},metals);
 state=addMoltenMetal(state,{metalId:"tin",amountMb:10,temperatureC:1000},metals);
 assert.equal(getCrucibleAmount(state),100);
 assert.ok(Math.abs(state.temperatureC - (119000 / 110)) < 1e-9);
 assert.equal(state.alloyId,null);
});
test("rejects unmelted input, unknown metals and capacity overflow atomically",()=>{
 const state=createCrucibleState(50);
 assert.throws(()=>addMoltenMetal(state,{metalId:"copper",amountMb:1,temperatureC:1000},metals),/below its melting/);
 assert.throws(()=>addMoltenMetal(state,{metalId:"lead",amountMb:1,temperatureC:1200},metals),/unknown metal/);
 assert.throws(()=>addMoltenMetal(state,{metalId:"copper",amountMb:51,temperatureC:1100},metals),/capacity/);
 assert.equal(getCrucibleAmount(state),0);
});
test("resolves an alloy only when recipe ratio and output melting temperature match",()=>{
 let state=createCrucibleState(500);
 state=addMoltenMetal(state,{metalId:"copper",amountMb:90,temperatureC:1100},metals);
 state=addMoltenMetal(state,{metalId:"tin",amountMb:10,temperatureC:1000},metals);
 const result=resolveCrucibleAlloy(state,alloys,metals);
 assert.equal(result.resolved,true);
 assert.equal(result.alloyId,"bronze");
 assert.equal(result.state.alloyId,"bronze");
});
test("rejects mixed metal pouring until a matching alloy is resolved",()=>{
 let state=createCrucibleState(500);
 state=addMoltenMetal(state,{metalId:"copper",amountMb:90,temperatureC:1100},metals);
 state=addMoltenMetal(state,{metalId:"tin",amountMb:10,temperatureC:1000},metals);
 assert.throws(()=>pourCrucible(state,50,100),/resolved/);
});
test("pours partial batches proportionally and preserves remaining melt",()=>{
 let state=createCrucibleState(500);
 state=addMoltenMetal(state,{metalId:"copper",amountMb:90,temperatureC:1100},metals);
 state=addMoltenMetal(state,{metalId:"tin",amountMb:10,temperatureC:1000},metals);
 state=resolveCrucibleAlloy(state,alloys,metals).state;
 const result=pourCrucible(state,25,50);
 assert.equal(result.casting.alloyId,"bronze");
 assert.equal(result.casting.components.copper,22.5);
 assert.equal(result.casting.components.tin,2.5);
 assert.equal(getCrucibleAmount(result.state),75);
 assert.equal(result.state.alloyId,"bronze");
});
test("rejects mold overflow and over-pouring without changing input",()=>{
 const state=createCrucibleState(100);
 const filled=addMoltenMetal(state,{metalId:"copper",amountMb:80,temperatureC:1100},metals);
 assert.throws(()=>pourCrucible(filled,51,50),/mold capacity/);
 assert.throws(()=>pourCrucible(filled,81,100),/insufficient/);
 assert.equal(getCrucibleAmount(filled),80);
});
test("emptying a crucible resets its heat and alloy state",()=>{
 let state=createCrucibleState(100);
 state=addMoltenMetal(state,{metalId:"copper",amountMb:20,temperatureC:1100},metals);
 const result=pourCrucible(state,20,50);
 assert.equal(getCrucibleAmount(result.state),0);
 assert.equal(result.state.temperatureC,20);
 assert.equal(result.state.alloyId,null);
});
