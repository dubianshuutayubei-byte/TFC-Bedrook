import test from "node:test";
import assert from "node:assert/strict";
import { createMoldState, fillMold, coolMoldCasting, advanceMoldCooling, extractCooledCasting } from "../packs/behavior_pack/scripts/core/mold-casting-service.mjs";

const metals={metals:[
 {id:"copper",meltTemperatureC:1080,solidificationTemperatureC:1080,specificHeatCapacity:1},
 {id:"tin",meltTemperatureC:230,solidificationTemperatureC:230,specificHeatCapacity:2},
 {id:"bronze",meltTemperatureC:950,solidificationTemperatureC:950,specificHeatCapacity:1}
]};
const copper={alloyId:null,components:{copper:100},amountMb:100,temperatureC:1100};
const bronze={alloyId:"bronze",components:{copper:90,tin:10},amountMb:100,temperatureC:1000};

test("creates reusable empty molds with positive capacity",()=>{
 assert.deepEqual(createMoldState(100),{capacityMb:100,contents:null,cooled:false});
 assert.throws(()=>createMoldState(0),/positive/);
});
test("fills an empty mold with a valid molten pour",()=>{
 const next=fillMold(createMoldState(100),copper);
 assert.equal(next.contents.amountMb,100);
 assert.equal(next.contents.components.copper,100);
 assert.equal(next.cooled,false);
});
test("rejects occupied molds, over-capacity pours and mismatched component totals",()=>{
 const full=fillMold(createMoldState(100),copper);
 assert.throws(()=>fillMold(full,copper),/occupied/);
 assert.throws(()=>fillMold(createMoldState(50),copper),/capacity/);
 assert.throws(()=>fillMold(createMoldState(100),{...copper,components:{copper:90}}),/does not equal/);
});
test("rejects zero and negative component amounts",()=>{
 assert.throws(()=>fillMold(createMoldState(),{...copper,components:{copper:110,tin:-10}}),/must be positive/);
 assert.throws(()=>fillMold(createMoldState(),{...copper,components:{copper:0}}),/must be positive/);
});
test("mixed metals require a resolved alloy id",()=>{
 assert.throws(()=>fillMold(createMoldState(100),{...bronze,alloyId:null}),/resolved alloy/);
 assert.equal(fillMold(createMoldState(100),bronze).contents.alloyId,"bronze");
});
test("casting remains in mold until it cools below its metal solidification point",()=>{
 const full=fillMold(createMoldState(100),copper);
 const hot=coolMoldCasting(full,metals,1100);
 assert.equal(hot.cooled,false);
 assert.equal(hot.reason,"ambient_too_hot");
 const cool=coolMoldCasting(full,metals,20);
 assert.equal(cool.cooled,true);
 assert.equal(cool.outputItemId,"tfc:copper_ingot");
 assert.equal(cool.state.cooled,true);
});
test("empty and unknown castings do not produce an output",()=>{
 assert.equal(coolMoldCasting(createMoldState(),metals).reason,"empty_mold");
 const unknown=fillMold(createMoldState(),{alloyId:null,components:{lead:10},amountMb:10,temperatureC:400});
 assert.equal(coolMoldCasting(unknown,metals).reason,"unknown_casting_metal");
});
test("extracts only cooled castings and returns a reusable empty mold",()=>{
 const filled=fillMold(createMoldState(100),bronze);
 assert.throws(()=>extractCooledCasting(filled),/cool/);
 const cooled=coolMoldCasting(filled,metals,20).state;
 const result=extractCooledCasting(cooled);
 assert.equal(result.casting.itemId,"tfc:bronze_ingot");
 assert.equal(result.casting.alloyId,"bronze");
 assert.deepEqual(result.state,{capacityMb:100,contents:null,cooled:false});
});
test("extraction does not mutate the cooled mold state",()=>{
 const cooled=coolMoldCasting(fillMold(createMoldState(),copper),metals,20).state;
 const result=extractCooledCasting(cooled);
 assert.equal(cooled.contents.amountMb,100);
 assert.equal(result.state.contents,null);
});

test("casting cools gradually using component heat capacity and elapsed ticks",()=>{
 const filled=fillMold(createMoldState(100),copper);
 const first=advanceMoldCooling(filled,metals,10,20);
 assert.equal(first.cooled,false);
 assert.equal(first.reason,"cooling_in_progress");
 assert.ok(first.temperatureC<1100);
 assert.ok(first.temperatureC>1080);
 const enough=advanceMoldCooling(first.state,metals,100000,20);
 assert.equal(enough.cooled,true);
 assert.equal(enough.state.contents.temperatureC,1080);
});
test("mold cooling rejects invalid ticks and missing component heat capacity",()=>{
 assert.throws(()=>advanceMoldCooling(fillMold(createMoldState(),copper),metals,-1),/non-negative/);
 const missing={metals:[{id:"copper",meltTemperatureC:1080}]};
 assert.throws(()=>advanceMoldCooling(fillMold(createMoldState(),copper),missing,10),/specific heat capacity/);
});
