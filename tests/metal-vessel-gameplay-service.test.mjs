import test from "node:test";
import assert from "node:assert/strict";
import { resolveHeatedIngotInput, addHeldHeatedIngotToCrucible, pourHeldMold, coolHeldMold, extractHeldMold, inspectCrucible } from "../packs/behavior_pack/scripts/core/metal-vessel-gameplay-service.mjs";
import { readMoldItemState } from "../packs/behavior_pack/scripts/core/metal-vessel-item-state.mjs";

class Stack{constructor(typeId,temperature){this.typeId=typeId;this.amount=1;this.props={"tfc:temperature_c":temperature};}getDynamicProperty(k){return this.props[k];}setDynamicProperties(v){Object.assign(this.props,v);}}
function world(){const map=new Map();return {getDynamicProperty:k=>map.get(k),setDynamicProperty(k,v){if(v===undefined)map.delete(k);else map.set(k,v);}};}
const loc={x:1,y:64,z:1},dim="minecraft:overworld";
test("only supported heated ingots at melt temperature can enter the crucible",()=>{
 assert.equal(resolveHeatedIngotInput(new Stack("tfc:heated_copper_ingot",1080)).ok,true);
 assert.equal(resolveHeatedIngotInput(new Stack("tfc:heated_copper_ingot",100)).reason,"below_melting_temperature");
 assert.equal(resolveHeatedIngotInput(new Stack("tfc:copper_ingot",1080)).reason,"unsupported_input_item");
});
test("gameplay service integrates heated input, item mold pour, cooling and extraction",()=>{
 const w=world(),mold=new Stack("tfc:fired_ingot_mold",undefined);
 const input=new Stack("tfc:heated_copper_ingot",1200);
 assert.equal(addHeldHeatedIngotToCrucible(w,dim,loc,input).ok,true);
 assert.equal(inspectCrucible(w,dim,loc).state.components.copper,100);
 const poured=pourHeldMold(w,dim,loc,mold,100);
 assert.equal(poured.ok,true);assert.equal(readMoldItemState(mold).state.contents.amountMb,100);
 assert.equal(coolHeldMold(mold).ok,true);
 class Output extends Stack {constructor(id,n){super(id,0);this.amount=n;}}
 const output=extractHeldMold(mold,Output,200);
 assert.equal(output.ok,true);assert.equal(output.itemId,"tfc:heated_copper_ingot");
 assert.equal(readMoldItemState(mold).state.contents,null);
});
test("crucible capacity failure does not report input consumption",()=>{
 const w=world(),stack=new Stack("tfc:heated_copper_ingot",1200);
 const result=addHeldHeatedIngotToCrucible(w,dim,loc,stack,200);
 assert.equal(result.ok,true);
 const second=addHeldHeatedIngotToCrucible(w,dim,loc,stack,200);
 assert.equal(second.ok,true);
 const third=addHeldHeatedIngotToCrucible(w,dim,loc,stack,200);
 assert.equal(third.ok,false);assert.equal(third.reason,"crucible_invalid_batch");
});ort test from "node:test";
import assert from "node:assert/strict";
import { resolveHeatedIngotInput, addHeldHeatedIngotToCrucible, pourHeldMold, coolHeldMold, extractHeldMold, inspectCrucible } from "../packs/behavior_pack/scripts/core/metal-vessel-gameplay-service.mjs";
import { readMoldItemState } from "../packs/behavior_pack/scripts/core/metal-vessel-item-state.mjs";

class Stack{constructor(typeId,temperature){this.typeId=typeId;this.amount=1;this.props={"tfc:temperature_c":temperature};}getDynamicProperty(k){return this.props[k];}setDynamicProperties(v){Object.assign(this.props,v);}}
function world(){const map=new Map();return {getDynamicProperty:k=>map.get(k),setDynamicProperty(k,v){if(v===undefined)map.delete(k);else map.set(k,v);}};}
const loc={x:1,y:64,z:1},dim="minecraft:overworld";
test("only supported heated ingots at melt temperature can enter the crucible",()=>{
 assert.equal(resolveHeatedIngotInput(new Stack("tfc:heated_copper_ingot",1080)).ok,true);
 assert.equal(resolveHeatedIngotInput(new Stack("tfc:heated_copper_ingot",100)).reason,"below_melting_temperature");
 assert.equal(resolveHeatedIngotInput(new Stack("tfc:copper_ingot",1080)).reason,"unsupported_input_item");
});
test("gameplay service integrates heated input, item mold pour, cooling and extraction",()=>{
 const w=world(),mold=new Stack("tfc:fired_ingot_mold",undefined);
 const input=new Stack("tfc:heated_copper_ingot",1200);
 assert.equal(addHeldHeatedIngotToCrucible(w,dim,loc,input).ok,true);
 assert.equal(inspectCrucible(w,dim,loc).state.components.copper,100);
 const poured=pourHeldMold(w,dim,loc,mold,100);
 assert.equal(poured.ok,true);assert.equal(readMoldItemState(mold).state.contents.amountMb,100);
 assert.equal(coolHeldMold(mold).ok,true);
 class Output extends Stack {constructor(id,n){super(id,0);this.amount=n;}}
 const output=extractHeldMold(mold,Output,200);
 assert.equal(output.ok,true);assert.equal(output.itemId,"tfc:heated_copper_ingot");
 assert.equal(readMoldItemState(mold).state.contents,null);
});
test("crucible capacity failure does not report input consumption",()=>{
 const w=world(),stack=new Stack("tfc:heated_copper_ingot",1200);
 const result=addHeldHeatedIngotToCrucible(w,dim,loc,stack,50);
 assert.equal(result.ok,true);
 const second=addHeldHeatedIngotToCrucible(w,dim,loc,stack,50);
 assert.equal(second.ok,false);assert.equal(second.reason,"crucible_invalid_batch");
});
