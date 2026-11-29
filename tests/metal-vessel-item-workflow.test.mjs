import test from "node:test";
import assert from "node:assert/strict";
import { addMetalToCrucibleAt } from "../packs/behavior_pack/scripts/core/metal-vessel-runtime-service.mjs";
import { readMoldItemState } from "../packs/behavior_pack/scripts/core/metal-vessel-item-state.mjs";
import { pourCrucibleIntoMoldItemAt, coolMoldItem, extractCooledMoldItem } from "../packs/behavior_pack/scripts/core/metal-vessel-item-workflow.mjs";

class Stack {constructor(typeId="tfc:fired_ingot_mold",amount=1){this.typeId=typeId;this.amount=amount;this.props={};}getDynamicProperty(k){return this.props[k];}setDynamicProperties(v){Object.assign(this.props,v);}}
function world(){const values=new Map();return {getDynamicProperty(k){return values.get(k);},setDynamicProperty(k,v){if(v===undefined)values.delete(k);else values.set(k,v);}};}
const dimension="minecraft:overworld",pos={x:0,y:64,z:0};
const metals={metals:[{id:"copper",meltTemperatureC:1080,solidificationTemperatureC:1080,specificHeatCapacity:1},{id:"tin",meltTemperatureC:230,solidificationTemperatureC:230,specificHeatCapacity:2},{id:"bronze",meltTemperatureC:950,solidificationTemperatureC:950,specificHeatCapacity:1}]};
const alloys={recipes:[{id:"bronze",components:{copper:[0.88,0.92],tin:[0.08,0.12]}}]};
test("pours crucible contents into one specific mold stack",()=>{
 const w=world(),mold=new Stack();
 addMetalToCrucibleAt(w,dimension,pos,{metalId:"copper",amountMb:100,temperatureC:1200},metals);
 const result=pourCrucibleIntoMoldItemAt(w,dimension,pos,mold,100,metals,alloys,100,10);
 assert.equal(result.ok,true);assert.equal(readMoldItemState(mold).state.contents.amountMb,100);
});
test("prevents a second pour into the same occupied mold stack",()=>{
 const w=world(),mold=new Stack();
 addMetalToCrucibleAt(w,dimension,pos,{metalId:"copper",amountMb:100,temperatureC:1200},metals);
 assert.equal(pourCrucibleIntoMoldItemAt(w,dimension,pos,mold,50,metals,alloys,100,10).ok,true);
 assert.equal(pourCrucibleIntoMoldItemAt(w,dimension,pos,mold,10,metals,alloys,100,10).reason,"mold_occupied");
});
test("rolls back item payload when crucible save fails",()=>{
 const w=world(),mold=new Stack();
 addMetalToCrucibleAt(w,dimension,pos,{metalId:"copper",amountMb:100,temperatureC:1200},metals);
 const original=w.setDynamicProperty.bind(w);let writes=0;
 w.setDynamicProperty=(k,v)=>{writes++;if(writes===1)throw Error("save failure");return original(k,v);};
 const result=pourCrucibleIntoMoldItemAt(w,dimension,pos,mold,100,metals,alloys,100,0);
 assert.equal(result.ok,false);assert.equal(result.reason,"crucible_save_failed_rolled_back");
 assert.equal(readMoldItemState(mold).state.contents,null);
});
test("cooling and extraction return a heated ingot stack and empty mold",()=>{
 const w=world(),mold=new Stack();
 addMetalToCrucibleAt(w,dimension,pos,{metalId:"copper",amountMb:100,temperatureC:1200},metals);
 pourCrucibleIntoMoldItemAt(w,dimension,pos,mold,100,metals,alloys);
 assert.equal(coolMoldItem(mold,metals,20000,20).ok,true);
 class OutputStack extends Stack {setDynamicProperties(v){Object.assign(this.props,v);}}
 const result=extractCooledMoldItem(mold,OutputStack,120);
 assert.equal(result.ok,true);assert.equal(result.itemId,"tfc:heated_copper_ingot");
 assert.equal(readMoldItemState(mold).state.contents,null);
});
test("refuses extraction before cooling",()=>{
 const w=world(),mold=new Stack();
 addMetalToCrucibleAt(w,dimension,pos,{metalId:"copper",amountMb:100,temperatureC:1200},metals);
 pourCrucibleIntoMoldItemAt(w,dimension,pos,mold,100,metals,alloys);
 class OutputStack extends Stack {}
 const result=extractCooledMoldItem(mold,OutputStack,120);
 assert.equal(result.ok,false);assert.equal(result.reason,"extraction_rejected");
});

test("casting cooling requires elapsed ticks and persists the cooling clock",()=>{
 const w=world(),mold=new Stack();
 addMetalToCrucibleAt(w,dimension,pos,{metalId:"copper",amountMb:100,temperatureC:1200},metals);
 pourCrucibleIntoMoldItemAt(w,dimension,pos,mold,100,metals,alloys,100,100);
 const immediate=coolMoldItem(mold,metals,100,20);
 assert.equal(immediate.ok,false);
 assert.equal(immediate.reason,"cooling_in_progress");
 const after=coolMoldItem(mold,metals,20000,20);
 assert.equal(after.ok,true);
 assert.equal(after.reason,"cooled");
});
test("a tick counter reset never causes negative elapsed cooling",()=>{
 const w=world(),mold=new Stack();
 addMetalToCrucibleAt(w,dimension,pos,{metalId:"copper",amountMb:100,temperatureC:1200},metals);
 pourCrucibleIntoMoldItemAt(w,dimension,pos,mold,100,metals,alloys,100,1000);
 const reset=coolMoldItem(mold,metals,5,20);
 assert.equal(reset.ok,false);
 assert.equal(reset.reason,"cooling_in_progress");
 assert.equal(reset.lastUpdatedTick,5);
});
