import test from "node:test";
import assert from "node:assert/strict";
import { resolveHeatedIngotInput, addHeldHeatedIngotToCrucible, pourHeldMold, coolHeldMold, extractHeldMold, inspectCrucible } from "../packs/behavior_pack/scripts/core/metal-vessel-gameplay-service.mjs";
import { readMoldItemState } from "../packs/behavior_pack/scripts/core/metal-vessel-item-state.mjs";

class Stack {
 constructor(typeId,temperature){this.typeId=typeId;this.amount=1;this.props={"tfc:temperature_c":temperature};}
 getDynamicProperty(key){return this.props[key];}
 setDynamicProperties(values){Object.assign(this.props,values);}
}
function world(){
 const map=new Map();
 return {getDynamicProperty:key=>map.get(key),setDynamicProperty(key,value){if(value===undefined)map.delete(key);else map.set(key,value);}};
}
const location={x:1,y:64,z:1},dimensionId="minecraft:overworld";

test("only supported heated ingots at melt temperature can enter the crucible",()=>{
 assert.equal(resolveHeatedIngotInput(new Stack("tfc:heated_copper_ingot",1080)).ok,true);
 assert.equal(resolveHeatedIngotInput(new Stack("tfc:heated_copper_ingot",100)).reason,"below_melting_temperature");
 assert.equal(resolveHeatedIngotInput(new Stack("tfc:copper_ingot",1080)).reason,"unsupported_input_item");
});

test("gameplay service integrates heated input, item mold pour, cooling and extraction",()=>{
 const storage=world(),mold=new Stack("tfc:fired_ingot_mold",undefined);
 const input=new Stack("tfc:heated_copper_ingot",1200);
 assert.equal(addHeldHeatedIngotToCrucible(storage,dimensionId,location,input).ok,true);
 assert.equal(inspectCrucible(storage,dimensionId,location).state.components.copper,100);
 const poured=pourHeldMold(storage,dimensionId,location,mold,100,100,100);
 assert.equal(poured.ok,true);
 assert.equal(readMoldItemState(mold).state.contents.amountMb,100);
 assert.equal(coolHeldMold(mold,2000).ok,true);
 class OutputStack extends Stack {constructor(id,amount){super(id,0);this.amount=amount;}}
 const output=extractHeldMold(mold,OutputStack,200);
 assert.equal(output.ok,true);
 assert.equal(output.itemId,"tfc:heated_copper_ingot");
 assert.equal(readMoldItemState(mold).state.contents,null);
});

test("crucible capacity failure does not report input consumption",()=>{
 const storage=world(),stack=new Stack("tfc:heated_copper_ingot",1200);
 assert.equal(addHeldHeatedIngotToCrucible(storage,dimensionId,location,stack,200).ok,true);
 assert.equal(addHeldHeatedIngotToCrucible(storage,dimensionId,location,stack,200).ok,true);
 const third=addHeldHeatedIngotToCrucible(storage,dimensionId,location,stack,200);
 assert.equal(third.ok,false);
 assert.equal(third.reason,"invalid_batch");
});
