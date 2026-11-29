import test from "node:test";
import assert from "node:assert/strict";
import { createCrucibleState, addMoltenMetal, resolveCrucibleAlloy } from "../packs/behavior_pack/scripts/core/crucible-service.mjs";
import { createMoldState, fillMold, coolMoldCasting } from "../packs/behavior_pack/scripts/core/mold-casting-service.mjs";
import { serializeCrucibleState, deserializeCrucibleState, serializeMoldState, deserializeMoldState } from "../packs/behavior_pack/scripts/core/metal-vessel-state-codec.mjs";

const metals={metals:[
 {id:"copper",meltTemperatureC:1080,specificHeatCapacity:1,solidificationTemperatureC:1080},
 {id:"tin",meltTemperatureC:230,specificHeatCapacity:2,solidificationTemperatureC:230},
 {id:"bronze",meltTemperatureC:950,specificHeatCapacity:1,solidificationTemperatureC:950}
]};
const alloys={recipes:[{id:"bronze",components:{copper:[0.88,0.92],tin:[0.08,0.12]}}]};

test("crucible state survives a JSON save/load round trip",()=>{
 let state=createCrucibleState(500);
 state=addMoltenMetal(state,{metalId:"copper",amountMb:90,temperatureC:1100},metals);
 state=addMoltenMetal(state,{metalId:"tin",amountMb:10,temperatureC:1000},metals);
 state=resolveCrucibleAlloy(state,alloys,metals).state;
 assert.deepEqual(deserializeCrucibleState(serializeCrucibleState(state)),state);
});
test("rejects invalid crucible states and unsupported schema",()=>{
 assert.throws(()=>serializeCrucibleState({...createCrucibleState(),capacityMb:-1}),/capacity or temperature/);
 assert.throws(()=>deserializeCrucibleState("not-json"),/valid JSON/);
 assert.throws(()=>deserializeCrucibleState(JSON.stringify({schemaVersion:99,kind:"crucible",state:{}})),/unsupported/);
});
test("empty mold state survives a JSON save/load round trip",()=>{
 const state=createMoldState(120);
 assert.deepEqual(deserializeMoldState(serializeMoldState(state)),state);
});
test("filled hot mold state survives a JSON save/load round trip",()=>{
 const state=fillMold(createMoldState(120),{alloyId:"bronze",components:{copper:108,tin:12},amountMb:120,temperatureC:1000});
 assert.deepEqual(deserializeMoldState(serializeMoldState(state)),state);
});
test("cooled mold state survives a JSON save/load round trip",()=>{
 const filled=fillMold(createMoldState(120),{alloyId:"bronze",components:{copper:108,tin:12},amountMb:120,temperatureC:1000});
 const cooled=coolMoldCasting(filled,metals,20).state;
 assert.deepEqual(deserializeMoldState(serializeMoldState(cooled)),cooled);
});
test("rejects corrupt mold payloads and mixed metals without alloy identity",()=>{
 assert.throws(()=>deserializeMoldState(""),/invalid length/);
 assert.throws(()=>serializeMoldState({capacityMb:100,contents:{alloyId:null,components:{copper:90,tin:10},amountMb:100,temperatureC:1000},cooled:false}),/alloy id/);
});
