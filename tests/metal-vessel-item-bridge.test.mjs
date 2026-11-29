import test from "node:test";
import assert from "node:assert/strict";
import { HEATED_METAL_PROFILES, resolveCastingOutputItemId, createCastingOutputStack } from "../packs/behavior_pack/scripts/core/metal-vessel-item-bridge.mjs";

test("maps copper, tin and bronze castings to existing heated ingot items",()=>{
 assert.deepEqual(resolveCastingOutputItemId({alloyId:null,components:{copper:100}}),{itemId:"tfc:heated_copper_ingot",heated:true,metalId:"copper"});
 assert.deepEqual(resolveCastingOutputItemId({alloyId:null,components:{tin:100}}),{itemId:"tfc:heated_tin_ingot",heated:true,metalId:"tin"});
 assert.deepEqual(resolveCastingOutputItemId({alloyId:"bronze",components:{copper:90,tin:10}}),{itemId:"tfc:heated_bronze_ingot",heated:true,metalId:"bronze"});
});
test("falls back to registered base-ingot naming for metals without heat profiles",()=>{
 assert.deepEqual(resolveCastingOutputItemId({alloyId:null,components:{silver:100}}),{itemId:"tfc:silver_ingot",heated:false,metalId:"silver"});
});
test("rejects ambiguous unresolved mixtures and malformed casting data",()=>{
 assert.throws(()=>resolveCastingOutputItemId({components:{copper:50,tin:50}}),/one metal or a resolved alloy/);
 assert.throws(()=>resolveCastingOutputItemId({components:{copper:0}}),/one metal or a resolved alloy/);
 assert.throws(()=>resolveCastingOutputItemId(null),/casting is required/);
});
test("creates heated item stack with the shared temperature profile",()=>{
 class FakeItemStack {constructor(typeId,amount){this.typeId=typeId;this.amount=amount;this.props={};}setDynamicProperties(value){this.props={...value};}}
 const result=createCastingOutputStack({components:{copper:100}},FakeItemStack,240);
 assert.equal(result.stack.typeId,"tfc:heated_copper_ingot");
 assert.equal(result.stack.amount,1);
 assert.equal(result.stack.props["tfc:temperature_c"],HEATED_METAL_PROFILES["tfc:heated_copper_ingot"].initialTemperatureC);
 assert.equal(result.stack.props["tfc:heat_updated_tick"],240);
});
test("rejects invalid ItemStack constructor and tick",()=>{
 assert.throws(()=>createCastingOutputStack({components:{copper:1}},null,1),/constructor/);
 class FakeItemStack {}
 assert.throws(()=>createCastingOutputStack({components:{copper:1}},FakeItemStack,-1),/nowTick/);
});

test("runtime inventory cooling uses the shared metal vessel item bridge profiles",async()=>{
 const {readFile}=await import("node:fs/promises");
 const {resolve,dirname,join}=await import("node:path");
 const {fileURLToPath}=await import("node:url");
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const runtime=await readFile(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.match(runtime,/import \{ HEATED_METAL_PROFILES \} from "\.\/core\/metal-vessel-item-bridge\.mjs"/);
 assert.match(runtime,/const profile=HEATED_METAL_PROFILES\[id\]/);
 assert.doesNotMatch(runtime,/const HEATED_METAL_PROFILES=Object\.freeze/);
});

test("heated casting outputs resolve to registered behavior-pack items",async()=>{
 const {readFile}=await import("node:fs/promises");
 const {resolve,dirname,join}=await import("node:path");
 const {fileURLToPath}=await import("node:url");
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 for(const id of ["heated_copper_ingot","heated_tin_ingot","heated_bronze_ingot"]){
  const item=JSON.parse(await readFile(join(root,"packs/behavior_pack/items",id+".json"),"utf8"));
  assert.equal(item["minecraft:item"].description.identifier,"tfc:"+id);
 }
});
