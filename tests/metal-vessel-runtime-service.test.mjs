import test from "node:test";
import assert from "node:assert/strict";
import { addMetalToCrucibleAt, loadCrucibleAt, loadMoldAt, pourCrucibleIntoMoldAt, coolMoldAt, extractCooledMoldAt } from "../packs/behavior_pack/scripts/core/metal-vessel-runtime-service.mjs";

function fakeWorld({failOnWriteAt=0}={}) {
 const values=new Map();let writes=0;
 return {values,getDynamicProperty(key){return values.get(key);},setDynamicProperty(key,value){writes++;if(failOnWriteAt===writes)throw Error("injected write failure");if(value===undefined)values.delete(key);else values.set(key,value);}};
}
const metals={metals:[
 {id:"copper",meltTemperatureC:1080,specificHeatCapacity:1,solidificationTemperatureC:1080},
 {id:"tin",meltTemperatureC:230,specificHeatCapacity:2,solidificationTemperatureC:230},
 {id:"bronze",meltTemperatureC:950,specificHeatCapacity:1,solidificationTemperatureC:950}
]};
const alloys={recipes:[{id:"bronze",components:{copper:[0.88,0.92],tin:[0.08,0.12]}}]};
const crucible={x:0,y:64,z:0},mold={x:1,y:64,z:0},dimension="minecraft:overworld";

test("loads a new crucible and persists a molten metal batch",()=>{
 const world=fakeWorld();
 assert.equal(loadCrucibleAt(world,dimension,crucible).existed,false);
 const result=addMetalToCrucibleAt(world,dimension,crucible,{metalId:"copper",amountMb:90,temperatureC:1100},metals);
 assert.equal(result.ok,true);assert.equal(loadCrucibleAt(world,dimension,crucible).state.components.copper,90);
});
test("rejects invalid batch without changing persisted crucible",()=>{
 const world=fakeWorld();addMetalToCrucibleAt(world,dimension,crucible,{metalId:"copper",amountMb:90,temperatureC:1100},metals);
 const result=addMetalToCrucibleAt(world,dimension,crucible,{metalId:"tin",amountMb:10,temperatureC:100},metals);
 assert.equal(result.ok,false);assert.equal(result.reason,"invalid_batch");
 assert.equal(loadCrucibleAt(world,dimension,crucible).state.components.copper,90);
});
test("pours alloy into a mold and persists both vessel states",()=>{
 const world=fakeWorld();
 addMetalToCrucibleAt(world,dimension,crucible,{metalId:"copper",amountMb:90,temperatureC:1200},metals);
 addMetalToCrucibleAt(world,dimension,crucible,{metalId:"tin",amountMb:10,temperatureC:1100},metals);
 const result=pourCrucibleIntoMoldAt(world,dimension,crucible,mold,100,100,metals,alloys);
 assert.equal(result.ok,true);assert.equal(result.casting.alloyId,"bronze");
 assert.equal(loadCrucibleAt(world,dimension,crucible).state.components.copper,undefined);
 assert.equal(loadMoldAt(world,dimension,mold).state.contents.alloyId,"bronze");
});
test("does not pour into an occupied mold",()=>{
 const world=fakeWorld();
 addMetalToCrucibleAt(world,dimension,crucible,{metalId:"copper",amountMb:100,temperatureC:1200},metals);
 pourCrucibleIntoMoldAt(world,dimension,crucible,mold,50,100,metals,alloys);
 const result=pourCrucibleIntoMoldAt(world,dimension,crucible,mold,10,100,metals,alloys);
 assert.equal(result.ok,false);assert.equal(result.reason,"mold_occupied");
});
test("rolls back mold state when crucible persistence fails after mold save",()=>{
 const world=fakeWorld();
 addMetalToCrucibleAt(world,dimension,crucible,{metalId:"copper",amountMb:100,temperatureC:1200},metals);
 const original=world.setDynamicProperty.bind(world);let writes=0;
 world.setDynamicProperty=(key,value)=>{writes++;if(writes===2)throw Error("crucible save failure");return original(key,value);};
 const result=pourCrucibleIntoMoldAt(world,dimension,crucible,mold,50,100,metals,alloys);
 assert.equal(result.ok,false);assert.equal(result.reason,"crucible_save_failed_rolled_back");
 assert.equal(loadMoldAt(world,dimension,mold).state.contents,null);
});
test("extracts only cooled castings and resets mold state",()=>{
 const world=fakeWorld();
 addMetalToCrucibleAt(world,dimension,crucible,{metalId:"copper",amountMb:100,temperatureC:1200},metals);
 pourCrucibleIntoMoldAt(world,dimension,crucible,mold,100,100,metals,alloys);
 assert.equal(loadMoldAt(world,dimension,mold).state.cooled,false);
 assert.equal(coolMoldAt(world,dimension,mold,metals,20).ok,true);
 const result=extractCooledMoldAt(world,dimension,mold);
 assert.equal(result.ok,true);assert.equal(result.casting.itemId,"tfc:copper_ingot");
 assert.equal(loadMoldAt(world,dimension,mold).state.contents,null);
});
