import test from "node:test";
import assert from "node:assert/strict";
import { createCrucibleState, addMoltenMetal } from "../packs/behavior_pack/scripts/core/crucible-service.mjs";
import { createMoldState, fillMold } from "../packs/behavior_pack/scripts/core/mold-casting-service.mjs";
import { loadCrucibleWorldState, saveCrucibleWorldState, loadMoldWorldState, saveMoldWorldState, clearMetalVesselWorldState } from "../packs/behavior_pack/scripts/core/metal-vessel-world-store.mjs";

function fakeWorld(initial={}) {
 const values=new Map(Object.entries(initial));
 return {
  values,
  getDynamicProperty(key){return values.get(key);},
  setDynamicProperty(key,value){if(value===undefined)values.delete(key);else values.set(key,value);}
 };
}
const metals={metals:[{id:"copper",meltTemperatureC:1080,specificHeatCapacity:1}]};

test("world store persists and restores a crucible under a namespaced key",()=>{
 const world=fakeWorld(),state=addMoltenMetal(createCrucibleState(250),{metalId:"copper",amountMb:80,temperatureC:1100},metals);
 assert.equal(saveCrucibleWorldState(world,"overworld:1,2,3:crucible",state).ok,true);
 const loaded=loadCrucibleWorldState(world,"overworld:1,2,3:crucible",createCrucibleState());
 assert.equal(loaded.reason,"loaded");assert.deepEqual(loaded.state,state);
 assert.ok([...world.values.keys()][0].startsWith("tfc:metal_vessel:v1:"));
});
test("world store persists and restores a mold",()=>{
 const world=fakeWorld(),state=fillMold(createMoldState(100),{alloyId:null,components:{copper:50},amountMb:50,temperatureC:1100});
 assert.equal(saveMoldWorldState(world,"overworld:4,5,6:mold",state).ok,true);
 assert.deepEqual(loadMoldWorldState(world,"overworld:4,5,6:mold",createMoldState()).state,state);
});
test("missing world state returns the caller's fallback",()=>{
 const fallback=createCrucibleState(300),result=loadCrucibleWorldState(fakeWorld(),"missing",fallback);
 assert.equal(result.reason,"not_found");assert.equal(result.state,fallback);
});
test("corrupt world state is reported without throwing",()=>{
 const world=fakeWorld({"tfc:metal_vessel:v1:bad":"{broken"});
 const result=loadCrucibleWorldState(world,"bad",createCrucibleState());
 assert.equal(result.ok,false);assert.equal(result.reason,"corrupt_state");
});
test("write and read failures are reported",()=>{
 const broken={getDynamicProperty(){throw Error("read");},setDynamicProperty(){throw Error("write");}};
 assert.equal(loadMoldWorldState(broken,"m",createMoldState()).reason,"read_failed");
 assert.equal(saveMoldWorldState(broken,"m",createMoldState()).reason,"write_failed");
});
test("clear removes the stored state and rejects invalid keys",()=>{
 const world=fakeWorld();saveCrucibleWorldState(world,"k",createCrucibleState());
 assert.equal(clearMetalVesselWorldState(world,"k").ok,true);
 assert.equal(loadCrucibleWorldState(world,"k",createCrucibleState()).reason,"not_found");
 assert.throws(()=>saveCrucibleWorldState(world,"",createCrucibleState()),/storage key/);
});
