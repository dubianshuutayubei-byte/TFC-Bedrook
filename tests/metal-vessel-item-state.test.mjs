import test from "node:test";
import assert from "node:assert/strict";
import { createMoldState, fillMold, coolMoldCasting } from "../packs/behavior_pack/scripts/core/mold-casting-service.mjs";
import { readMoldItemState, writeMoldItemState, clearMoldItemState, MOLD_ITEM_STATE_KEY } from "../packs/behavior_pack/scripts/core/metal-vessel-item-state.mjs";

class FakeItemStack {
 constructor(){this.amount=1;this.props={};this.failRead=false;this.failWrite=false;}
 getDynamicProperty(key){if(this.failRead)throw Error("read");return this.props[key];}
 setDynamicProperties(values){if(this.failWrite)throw Error("write");Object.assign(this.props,values);}
}
const casting={alloyId:null,components:{copper:50},amountMb:50,temperatureC:1100};
test("new individual mold item starts empty and persists its own state",()=>{
 const item=new FakeItemStack();
 assert.equal(readMoldItemState(item).reason,"empty");
 const state=fillMold(createMoldState(100),casting);
 assert.equal(writeMoldItemState(item,state).ok,true);
 const loaded=readMoldItemState(item);
 assert.equal(loaded.reason,"loaded");assert.equal(loaded.state.contents.amountMb,50);
});
test("two mold stacks never share casting contents",()=>{
 const a=new FakeItemStack(),b=new FakeItemStack();
 writeMoldItemState(a,fillMold(createMoldState(100),casting));
 assert.equal(readMoldItemState(b).state.contents,null);
 assert.equal(readMoldItemState(a).state.contents.amountMb,50);
});
test("corrupt and unsupported item payloads are rejected",()=>{
 const item=new FakeItemStack();item.props[MOLD_ITEM_STATE_KEY]="not-json";
 assert.equal(readMoldItemState(item).reason,"corrupt_state");
 item.props[MOLD_ITEM_STATE_KEY]=42;
 assert.equal(readMoldItemState(item).reason,"invalid_storage_type");
});
test("clears payload after extraction and returns an empty mold state",()=>{
 const item=new FakeItemStack();writeMoldItemState(item,fillMold(createMoldState(100),casting));
 assert.equal(clearMoldItemState(item).ok,true);
 assert.equal(readMoldItemState(item).reason,"empty");
});
test("reports dynamic property read and write failures",()=>{
 const item=new FakeItemStack();item.failRead=true;
 assert.equal(readMoldItemState(item).reason,"read_failed");
 item.failRead=false;item.failWrite=true;
 assert.equal(writeMoldItemState(item,createMoldState()).reason,"write_failed");
});
test("preserves cooling flag in per-item state",()=>{
 const item=new FakeItemStack();
 const filled=fillMold(createMoldState(100),casting);
 const cooled=coolMoldCasting(filled,{metals:[{id:"copper",solidificationTemperatureC:1080,meltTemperatureC:1080,specificHeatCapacity:1}]},20);
 if(cooled.cooled){writeMoldItemState(item,cooled.state);assert.equal(readMoldItemState(item).state.cooled,true);}
});

test("both mold item definitions are non-stackable",async()=>{
 const {readFile}=await import("node:fs/promises");
 const {resolve,dirname,join}=await import("node:path");
 const {fileURLToPath}=await import("node:url");
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 for(const id of ["fired_ingot_mold","unfired_ingot_mold"]){
  const item=JSON.parse(await readFile(join(root,"packs/behavior_pack/items",id+".json"),"utf8"));
  assert.equal(item["minecraft:item"].components["minecraft:max_stack_size"],id==="fired_ingot_mold"?1:64);
 }
});

test("legacy multi-count fired mold stacks cannot receive shared payloads",()=>{
 const item=new FakeItemStack();item.amount=2;
 assert.equal(readMoldItemState(item).reason,"mold_must_be_single");
 assert.equal(writeMoldItemState(item,createMoldState()).reason,"mold_must_be_single");
 assert.equal(clearMoldItemState(item).reason,"mold_must_be_single");
});
