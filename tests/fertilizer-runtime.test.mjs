import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const data=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/fertilizer-profiles.json"),"utf8"));
test("bone meal, compost and wood ash are connected as fertilizers",()=>{
 for(const id of ["minecraft:bone_meal","tfc:compost","tfc:wood_ash","tfc:powder/saltpeter"])assert.ok(runtime.includes('"'+id+'"'));
 assert.match(runtime,/applyFertilizer\(soil,fertilizer\.nutrients\)/);
 assert.equal(data.fertilizers.find(x=>x.id==="tfc:wood_ash").nutrients.phosphorus,10);
 assert.equal(data.fertilizers.find(x=>x.id==="tfc:wood_ash").nutrients.potassium,20);
});
test("bone meal and saltpeter match official TFC 1.21.x NPK values",()=>{
 const bone=data.fertilizers.find(x=>x.id==="minecraft:bone_meal");
 assert.deepEqual(bone.nutrients,{nitrogen:0,phosphorus:10,potassium:0});
 const saltpeter=data.fertilizers.find(x=>x.id==="tfc:powder/saltpeter");
 assert.deepEqual(saltpeter.nutrients,{nitrogen:10,phosphorus:0,potassium:40});
 const catalog=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/item-catalog.json"),"utf8"));
 assert.ok(Object.values(catalog.categories).flat().includes("tfc:powder/saltpeter"));
 const item=JSON.parse(readFileSync(join(root,"packs/behavior_pack/items/powder_saltpeter.json"),"utf8"));
 assert.equal(item["minecraft:item"].description.identifier,"tfc:powder/saltpeter");
});

test("breaking a firepit produces wood ash",()=>{
 assert.match(runtime,/playerBreakBlock\.subscribe/);
 assert.match(runtime,/brokenId==="tfc:firepit"/);
 assert.match(runtime,/player\.dimension\.spawnItem\(new ItemStack\("tfc:wood_ash",1\)/);
});

test("sylvite powder is a registered potassium fertilizer",()=>{
 assert.ok(runtime.includes('"tfc:powder/sylvite"'));
 assert.match(runtime,/"tfc:powder\/sylvite":\{name:"シルバイト粉末",nutrients:\{potassium:50\}\}/);
 const profile=data.fertilizers.find(x=>x.id==="tfc:powder/sylvite");
 assert.deepEqual(profile.nutrients,{nitrogen:0,phosphorus:0,potassium:50});
 const catalog=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/item-catalog.json"),"utf8"));
 assert.ok(Object.values(catalog.categories).flat().includes("tfc:powder/sylvite"));
 const item=JSON.parse(readFileSync(join(root,"packs/behavior_pack/items/powder_sylvite.json"),"utf8"));
 assert.equal(item["minecraft:item"].description.identifier,"tfc:powder/sylvite");
});

test("fertilizers can be applied directly to crops and update their supporting soil",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked(player,clicked){");
 const end=runtime.indexOf("\nasync function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/const fertilizer=FERTILIZER_PROFILES\[held\?\.typeId\]/);
 assert.match(section,/if\(!take\(player,held\.typeId,1\)\)return/);
 assert.match(section,/const nextSoil=applyFertilizer\(soil,fertilizer\.nutrients\)/);
 assert.match(section,/writeWorldState\(soilKey\(soilBlock\),nextSoil\)/);
 assert.match(section,/give\(player,held\.typeId,1\)/);
 assert.match(section,/作物に与えました/);
});


test("every canonical fertilizer profile has a valid NPK vector and a registered TFC item",()=>{
 const ids=new Set();
 for(const profile of data.fertilizers){
  assert.ok(profile.id&&!ids.has(profile.id),profile.id+" must be unique");
  ids.add(profile.id);
  for(const nutrient of ["nitrogen","phosphorus","potassium"]){
   const amount=profile.nutrients?.[nutrient];
   assert.ok(Number.isFinite(amount)&&amount>=0&&amount<=100,profile.id+" "+nutrient+" must be within 0..100");
  }
  if(profile.id.startsWith("tfc:")){
   const file=join(root,"packs/behavior_pack/items",profile.id.slice(4).replaceAll("/","_")+".json");
   const item=JSON.parse(readFileSync(file,"utf8"))["minecraft:item"];
   assert.equal(item.description.identifier,profile.id,profile.id+" item registration");
  }
 }
 assert.equal(ids.size,data.fertilizers.length);
});

test("runtime fertilizer registry contains exactly the canonical fertilizer IDs",()=>{
 const marker="const FERTILIZER_PROFILES=Object.freeze(";
 const start=runtime.indexOf(marker);
 const end=runtime.indexOf("\nfor(const profile of Object.values(FERTILIZER_PROFILES))",start);
 assert.ok(start>=0&&end>start,"runtime fertilizer registry must be present and bounded");
 const section=runtime.slice(start,end);
 const runtimeIds=[...section.matchAll(/"([^"]+)":\{name:/g)].map(match=>match[1]).sort();
 const canonicalIds=data.fertilizers.map(profile=>profile.id).sort();
 assert.deepEqual(runtimeIds,canonicalIds,"runtime must not omit or expose fertilizers absent from the canonical catalog");
});

test("runtime fertilizer application table stays synchronized with canonical fertilizer data",()=>{
 for(const profile of data.fertilizers){
  const nutrientEntries=Object.entries(profile.nutrients).filter(([,value])=>value!==0);
  const nutrients="{"+nutrientEntries.map(([key,value])=>key+":"+value).join(",")+"}";
  const expected='"'+profile.id+'":{name:"'+profile.name+'",nutrients:'+nutrients+"}";
  assert.ok(runtime.includes(expected),profile.id+" runtime profile must match canonical data");
 }
});

test("fertilizer application refunds the consumed item when soil persistence fails",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked(player,clicked){");
 const end=runtime.indexOf("\nasync function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 const take=section.indexOf("if(!take(player,held.typeId,1))return");
 const apply=section.indexOf("const nextSoil=applyFertilizer(soil,fertilizer.nutrients)",take);
 const save=section.indexOf("writeWorldState(soilKey(soilBlock),nextSoil)",apply);
 const refund=section.indexOf("give(player,held.typeId,1)",save);
 assert.ok(take>=0&&apply>take&&save>apply&&refund>save,"failed soil save must refund fertilizer after consumption");
});


test("runtime fertilizer profiles and nested NPK vectors are immutable",()=>{
 assert.match(runtime,/for\(const profile of Object\.values\(FERTILIZER_PROFILES\)\)\{\s*Object\.freeze\(profile\.nutrients\);\s*Object\.freeze\(profile\);\s*\}/);
 assert.match(runtime,/const FERTILIZER_PROFILES=Object\.freeze\(/);
});


test("soil inspection help lists every registered fertilizer including saltpeter",()=>{
 assert.ok(runtime.includes("骨粉・堆肥・木灰・硝石粉末・シルバイト粉末を持って操作すると"));
 for(const id of ["minecraft:bone_meal","tfc:compost","tfc:wood_ash","tfc:powder/saltpeter","tfc:powder/sylvite"]){
  assert.ok(runtime.includes('"'+id+'"'),id);
 }
});


test("guano and shellfish fertilizer values match official TFC 1.21.x",()=>{
 const guano=data.fertilizers.find(x=>x.id==="tfc:groundcover/guano");
 assert.deepEqual(guano.nutrients,{nitrogen:40,phosphorus:50,potassium:10});
 const shellfish=data.fertilizers.find(x=>x.id==="tfc:shellfish");
 assert.deepEqual(shellfish.nutrients,{nitrogen:0,phosphorus:15,potassium:0});
 assert.match(runtime,/"tfc:groundcover\/guano":\{name:"グアノ",nutrients:\{nitrogen:40,phosphorus:50,potassium:10\}\}/);
 assert.match(runtime,/"tfc:shellfish":\{name:"貝類",nutrients:\{phosphorus:15\}\}/);
 const guanoItem=JSON.parse(readFileSync(join(root,"packs/behavior_pack/items/groundcover_guano.json"),"utf8"));
 assert.equal(guanoItem["minecraft:item"].description.identifier,"tfc:groundcover/guano");
 const shellfishItem=JSON.parse(readFileSync(join(root,"packs/behavior_pack/items/shellfish.json"),"utf8"));
 assert.equal(shellfishItem["minecraft:item"].description.identifier,"tfc:shellfish");
 assert.equal(shellfishItem["minecraft:item"].components["tfc:consume_food"].nutrition,6);
 const foods=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/food-profiles.json"),"utf8"));
 assert.ok(foods.foods.some(x=>x.id==="shellfish"&&x.baseDecayPerHour===0.022&&x.decayModifier===5));
 assert.match(runtime,/"tfc:shellfish":0\.022/);
});

test("fertilizer feedback only lists nutrients supplied by the selected fertilizer",()=>{
 assert.match(runtime,/Object\.entries\(fertilizer\.nutrients\)\.filter\(\(\[,value\]\)=>value>0\)\.map\(\(\[name,value\]\)=>name\+" \+"\+value\)/);
});
