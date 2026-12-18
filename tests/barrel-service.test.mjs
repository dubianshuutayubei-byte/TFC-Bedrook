import test from "node:test";
import assert from "node:assert/strict";

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
 BARREL_RECIPES,FOOD_INPUTS,validateBarrelRecipeCatalog,addBarrelFluid,addBarrelItem,advanceBarrelState,collectBarrelFluid,collectBarrelOutput,
 createBarrelState,removeBarrelItem,findBarrelRecipe,startBarrelJob,toggleBarrelSeal
} from "../packs/behavior_pack/scripts/core/barrel-service.mjs";
import { FRUIT_PLANT_PROFILES } from "../packs/behavior_pack/scripts/core/fruit-plant-profiles.mjs";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

const root=join(dirname(fileURLToPath(import.meta.url)),"..");
const itemDir=join(root,"packs/behavior_pack/items");
const edibleIds=new Set(readdirSync(itemDir).filter(name=>name.endsWith(".json")).map(name=>JSON.parse(readFileSync(join(itemDir,name),"utf8"))["minecraft:item"]).filter(item=>item.components?.["tfc:consume_food"]).map(item=>item.description.identifier));

test("barrel accepts compatible fluid up to 1000 mB",()=>{
 const state=addBarrelFluid(createBarrelState(),"tfc:brine",250).state;
 assert.equal(state.fluidId,"tfc:brine");
 assert.equal(state.fluidAmount,250);
 assert.equal(addBarrelFluid(state,"tfc:vinegar",125).reason,"different_fluid");
 assert.equal(addBarrelFluid(state,"tfc:brine",800).reason,"full");
});

test("saltwater and vinegar create brine at the exact 9:1 ratio",()=>{
 const mixed=addBarrelFluid(createBarrelState({fluidId:"tfc:salt_water",fluidAmount:450}),"tfc:vinegar",50);
 assert.equal(mixed.ok,true);
 assert.equal(mixed.mixed,true);
 assert.equal(mixed.state.fluidId,"tfc:brine");
 assert.equal(mixed.state.fluidAmount,500);
 const wrong=addBarrelFluid(createBarrelState({fluidId:"tfc:salt_water",fluidAmount:450}),"tfc:vinegar",40);
 assert.equal(wrong.ok,false);
 assert.equal(wrong.reason,"ratio");
});

test("milk and vinegar create milk vinegar at the exact 9:1 ratio",()=>{
 const mixed=addBarrelFluid(createBarrelState({fluidId:"tfc:milk",fluidAmount:900}),"tfc:vinegar",100);
 assert.equal(mixed.ok,true);
 assert.equal(mixed.state.fluidId,"tfc:milk_vinegar");
 assert.equal(mixed.state.fluidAmount,1000);
});

test("barrel requires sealing and completes brining after three TFC hours",()=>{
 let state=addBarrelItem(createBarrelState(),{id:"tfc:raw_meat",amount:1}).state;
 state=addBarrelFluid(state,"tfc:brine",250).state;
 assert.equal(findBarrelRecipe(state).id,"tfc:brine_food");
 assert.equal(startBarrelJob(state,100).reason,"unsealed");
 state=toggleBarrelSeal(state).state;
 const started=startBarrelJob(state,100);
 assert.equal(started.ok,true);
 state=advanceBarrelState(started.state,3699);
 assert.ok(state.job);
 state=advanceBarrelState(state,3701);
 assert.equal(state.job,null);
 assert.deepEqual(state.output.traits,["brined"]);
 assert.equal(state.fluidAmount,125);
 const collected=collectBarrelOutput(state);
 assert.equal(collected.output.id,"tfc:raw_meat");
 assert.deepEqual(collected.output.traits,["brined"]);
});

test("pickling requires a brined item and vinegar",()=>{
 const state=createBarrelState({item:{id:"tfc:vegetable",amount:1,traits:["brined"]},fluidId:"tfc:vinegar",fluidAmount:250,sealed:true});
 assert.equal(findBarrelRecipe(state).id,"tfc:pickle_food");
 const started=startBarrelJob(state,0);
 const finished=advanceBarrelState(started.state,3600);
 assert.deepEqual(finished.output.traits,["brined","pickled"]);
 assert.equal(finished.fluidAmount,125);
});

test("milk vinegar becomes curdled milk after twelve sealed hours",()=>{
 const state=createBarrelState({fluidId:"tfc:milk_vinegar",fluidAmount:1000,sealed:true});
 assert.equal(findBarrelRecipe(state).id,"tfc:curdle_milk");
 const started=startBarrelJob(state,0);
 const finished=advanceBarrelState(started.state,14400);
 assert.equal(finished.fluidId,"tfc:curdled_milk");
 assert.equal(finished.fluidAmount,1000);
});

test("cheese consumes 625 mB curdled milk and retains the remainder",()=>{
 const state=createBarrelState({fluidId:"tfc:curdled_milk",fluidAmount:1000,sealed:true});
 const started=startBarrelJob(state,1000);
 assert.equal(started.recipe.id,"tfc:make_cheese");
 const finished=advanceBarrelState(started.state,29800);
 assert.equal(finished.output.id,"tfc:cheese");
 assert.equal(finished.output.amount,1);
 assert.equal(finished.fluidId,"tfc:curdled_milk");
 assert.equal(finished.fluidAmount,375);
 assert.equal(collectBarrelOutput(finished).output.id,"tfc:cheese");
});

test("barrel state sanitizes invalid item and fluid records",()=>{
 const state=createBarrelState({item:{id:"bad",amount:-1},fluidId:"wrong",fluidAmount:3000,sealed:true});
 assert.equal(state.item,null);
 assert.equal(state.fluidAmount,0);
 assert.equal(state.sealed,true);
});

test("remaining barrel fluid can be recovered after opening",()=>{
 const result=collectBarrelFluid(createBarrelState({fluidId:"tfc:vinegar",fluidAmount:125,sealed:false}));
 assert.equal(result.ok,true);
 assert.deepEqual(result.fluid,{id:"tfc:vinegar",amount:125});
 assert.equal(result.state.fluidAmount,0);
});

test("unsealed barrel input can be removed before processing",()=>{
 const state=createBarrelState({item:{id:"tfc:raw_meat",amount:1}});
 const result=removeBarrelItem(state);
 assert.equal(result.ok,true);
 assert.equal(result.item.id,"tfc:raw_meat");
 assert.equal(result.state.item,null);
 assert.equal(removeBarrelItem({...state,sealed:true}).reason,"sealed");
});

test("barrel processes the maximum matching item and fluid multiplier",()=>{
 let state=createBarrelState({item:{id:"tfc:raw_meat",amount:3},fluidId:"tfc:brine",fluidAmount:375});
 state=toggleBarrelSeal(state).state;
 const started=startBarrelJob(state,0);
 const finished=advanceBarrelState(started.state,3601);
 assert.equal(finished.item,null);
 assert.equal(finished.output.amount,3);
 assert.deepEqual(finished.output.traits,["brined"]);
 assert.equal(finished.fluidAmount,0);
});

test("vinegar preservation is applied on seal and removed immediately on opening",()=>{
 let state=createBarrelState({item:{id:"tfc:vegetable",amount:1,traits:["brined","pickled"]},fluidId:"tfc:vinegar",fluidAmount:125});
 state=toggleBarrelSeal(state).state;
 assert.ok(state.item.traits.includes("preserved_in_vinegar"));
 assert.equal(findBarrelRecipe(state),null);
 state=toggleBarrelSeal(state).state;
 assert.ok(!state.item.traits.includes("preserved_in_vinegar"));
});

test("rotten food cannot enter brining recipes",()=>{
 const rottenMeat=createBarrelState({item:{id:"tfc:raw_meat",amount:1,freshness:0},fluidId:"tfc:brine",fluidAmount:125,sealed:true});
 assert.equal(findBarrelRecipe(rottenMeat),null);
});

test("pickling does not grant vinegar preservation until the separate preservation recipe runs",()=>{
 const state=createBarrelState({item:{id:"tfc:vegetable",amount:1,traits:["brined"]},fluidId:"tfc:vinegar",fluidAmount:250,sealed:true});
 const started=startBarrelJob(state,0);
 const finished=advanceBarrelState(started.state,3601);
 assert.ok(finished.output.traits.includes("pickled"));
 assert.ok(!finished.output.traits.includes("preserved_in_vinegar"));
});

test("sealed barrel converts jute and sugarcane using official water ratios",()=>{
 let jute=createBarrelState({item:{id:"tfc:jute",amount:1},fluidId:"tfc:water",fluidAmount:200,sealed:true});
 const juteStart=startBarrelJob(jute,0);
 assert.equal(juteStart.recipe.id,"tfc:jute_fiber");
 jute=advanceBarrelState(juteStart.state,7201);
 assert.equal(jute.output.id,"tfc:jute_fiber");
 let sugar=createBarrelState({item:{id:"tfc:sugarcane",amount:1},fluidId:"tfc:water",fluidAmount:600,sealed:true});
 const sugarStart=startBarrelJob(sugar,0);
 assert.equal(sugarStart.recipe.id,"tfc:sugar");
 sugar=advanceBarrelState(sugarStart.state,7201);
 assert.equal(sugar.output.id,"minecraft:sugar");
});

test("all official TFC tannin log woods and wood blocks produce tannin",()=>{
 const woods=["birch","chestnut","douglas_fir","hickory","maple","oak","sequoia"];
 for(const wood of woods){
  for(const form of ["log","wood"]){
   const state=createBarrelState({item:{id:"tfc:wood/"+form+"/"+wood,amount:1},fluidId:"tfc:water",fluidAmount:1000,sealed:true});
   assert.equal(findBarrelRecipe(state).id,"tfc:tannin_logs");
   const started=startBarrelJob(state,0);
   assert.equal(started.ok,true);
   const finished=advanceBarrelState(started.state,7200);
   assert.equal(finished.fluidId,"tfc:tannin");
   assert.equal(finished.fluidAmount,1000);
  }
 }
});

test("all hide sizes support official water preparation and tannin conversion",()=>{
 const sizes=[
  {size:"small",water:300,tannin:300,leather:1},
  {size:"medium",water:400,tannin:400,leather:2},
  {size:"large",water:500,tannin:500,leather:3}
 ];
 for(const entry of sizes){
  const preparedInput=createBarrelState({item:{id:"tfc:"+entry.size+"_scraped_hide",amount:1},fluidId:"tfc:water",fluidAmount:entry.water,sealed:true});
  const preparedStart=startBarrelJob(preparedInput,100);
  assert.equal(preparedStart.recipe.id,"tfc:"+entry.size+"_prepared_hide");
  const prepared=advanceBarrelState(preparedStart.state,7300);
  assert.equal(prepared.output.id,"tfc:"+entry.size+"_prepared_hide");
  assert.equal(prepared.fluidAmount,0);
  const tanningInput=createBarrelState({item:prepared.output,fluidId:"tfc:tannin",fluidAmount:entry.tannin,sealed:true});
  const tanningStart=startBarrelJob(tanningInput,1000);
  assert.equal(tanningStart.recipe.id,"tfc:"+entry.size+"_leather");
  const leather=advanceBarrelState(tanningStart.state,8200);
  assert.equal(leather.output.id,"minecraft:leather");
  assert.equal(leather.output.amount,entry.leather);
  assert.equal(leather.fluidAmount,0);
 }
});

test("official TFC barrel durations use the 1200-tick game-hour scale",()=>{
 const cases=[
  [{item:{id:"tfc:raw_meat",amount:1},fluidId:"tfc:brine",fluidAmount:125,sealed:true},"tfc:brine_food",3600],
  [{item:{id:"tfc:jute",amount:1},fluidId:"tfc:water",fluidAmount:200,sealed:true},"tfc:jute_fiber",7200],
  [{fluidId:"tfc:milk_vinegar",fluidAmount:1000,sealed:true},"tfc:curdle_milk",14400],
  [{fluidId:"tfc:curdled_milk",fluidAmount:625,sealed:true},"tfc:make_cheese",28800]
 ];
 for(const [input,id,duration] of cases){
  const started=startBarrelJob(createBarrelState(input),100);
  assert.equal(started.recipe.id,id);
  assert.equal(started.state.job.endsAtTick,100+duration);
 }
});

test("barrel recipe durations match TFC hour timing",()=>{
 const byId=Object.fromEntries(BARREL_RECIPES.map(recipe=>[recipe.id,recipe.durationTicks]));
 assert.equal(byId["tfc:brine_food"],3600);
 assert.equal(byId["tfc:pickle_food"],3600);
 assert.equal(byId["tfc:curdle_milk"],14400);
 assert.equal(byId["tfc:make_cheese"],28800);
 assert.equal(byId["tfc:jute_fiber"],7200);
 assert.equal(byId["tfc:sugar"],7200);
 assert.equal(byId["tfc:tannin_logs"],7200);
 for(const size of ["small","medium","large"]){assert.equal(byId["tfc:"+size+"_prepared_hide"],7200);assert.equal(byId["tfc:"+size+"_leather"],7200);}
 assert.equal(byId["tfc:soak_papyrus"],7200);
});

test("opening a barrel interrupts a timed recipe without consuming inputs",()=>{
 let state=createBarrelState({item:{id:"tfc:raw_meat",amount:2},fluidId:"tfc:brine",fluidAmount:250});
 state=toggleBarrelSeal(state).state;
 const started=startBarrelJob(state,100);
 state=advanceBarrelState(started.state,2000);
 assert.ok(state.job);
 const opened=toggleBarrelSeal(state);
 assert.equal(opened.ok,true);
 assert.equal(opened.interrupted,true);
 assert.equal(opened.state.job,null);
 assert.equal(opened.state.sealed,false);
 assert.equal(opened.state.item.amount,2);
 assert.equal(opened.state.fluidAmount,250);
 const resealed=toggleBarrelSeal(opened.state).state;
 const restarted=startBarrelJob(resealed,3000);
 assert.equal(restarted.state.job.endsAtTick,6600);
});

test("an unsealed saved barrel cannot continue a timed recipe",()=>{
 const state=createBarrelState({
  item:{id:"tfc:raw_meat",amount:1},
  fluidId:"tfc:brine",fluidAmount:125,
  sealed:false,job:{recipeId:"tfc:brine_food",endsAtTick:5000}
 });
 const advanced=advanceBarrelState(state,6000);
 assert.equal(advanced.job,null);
 assert.equal(advanced.item.amount,1);
 assert.equal(advanced.fluidAmount,125);
});

test("official sealed barrel recipe catalog passes structural validation",()=>{
 assert.deepEqual(validateBarrelRecipeCatalog(),[]);
});
test("barrel recipe catalog validator catches duplicate IDs and invalid quantities",()=>{
 const invalid=[
  {...BARREL_RECIPES[0]},
  {...BARREL_RECIPES[0],fluidAmount:0},
  {...BARREL_RECIPES[0],id:BARREL_RECIPES[0].id},
  {...BARREL_RECIPES.find(recipe=>recipe.id==="tfc:tannin_logs"),inputItems:[]}
 ];
 const errors=validateBarrelRecipeCatalog(invalid);
 assert.ok(errors.some(error=>error.includes("duplicate recipe id")));
 assert.ok(errors.some(error=>error.includes("invalid input fluid amount")));
 assert.ok(errors.some(error=>error.includes("invalid item input list")));
});

test("barrel item freshness timestamps survive state normalization",()=>{
 const state=createBarrelState({item:{id:"tfc:raw_meat",amount:1,freshness:82,freshnessTick:72000}});
 assert.equal(state.item.freshness,82);
 assert.equal(state.item.freshnessTick,72000);
 const legacy=createBarrelState({item:{id:"tfc:raw_meat",amount:1,freshness:82}});
 assert.equal(legacy.item.freshnessTick,null);
});


test("every custom barrel recipe output resolves to a registered item definition",()=>{
 const root=join(dirname(fileURLToPath(import.meta.url)),"..");
 const outputs=new Set(BARREL_RECIPES.map(recipe=>recipe.outputType).filter(id=>typeof id==="string"&&id!=="same"&&id.startsWith("tfc:")));
 for(const id of outputs){
  const file=id.slice("tfc:".length).replaceAll("/","_")+".json";
  const path=join(root,"packs/behavior_pack/items",file);
  assert.ok(existsSync(path),id+" must have an item definition");
  const definition=JSON.parse(readFileSync(path,"utf8"))["minecraft:item"];
  assert.equal(definition?.description?.identifier,id,id+" item definition must declare the exact output ID");
 }
});


test("all fruit-tree and berry harvests can be brined and pickled in barrels",()=>{
 for(const [plantId,profile] of Object.entries(FRUIT_PLANT_PROFILES)){
  const product=profile.product;
  assert.ok(FOOD_INPUTS.has(product),plantId+" harvest must be a barrel food input");
  const fresh={id:product,amount:1,freshness:100,freshnessTick:0};
  const brineState=createBarrelState({item:fresh,fluidId:"tfc:brine",fluidAmount:125,sealed:true});
  assert.equal(findBarrelRecipe(brineState)?.id,"tfc:brine_food",plantId+" brining recipe");
  const pickleState=createBarrelState({item:{...fresh,traits:["brined"]},fluidId:"tfc:vinegar",fluidAmount:125,sealed:true});
  assert.equal(findBarrelRecipe(pickleState)?.id,"tfc:pickle_food",plantId+" pickling recipe");
 }
});


test("every edible crop harvest can enter barrel preservation",()=>{
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  if(!edibleIds.has(profile.harvest))continue;
  assert.ok(FOOD_INPUTS.has(profile.harvest),cropId+" harvest "+profile.harvest+" must be a barrel food input");
 }
});


test("registered shellfish food can be preserved with brine and vinegar",()=>{
 assert.ok(edibleIds.has("tfc:shellfish"),"shellfish must be an edible item");
 assert.ok(FOOD_INPUTS.has("tfc:shellfish"),"shellfish must be accepted as a barrel food input");
 const brine=createBarrelState({item:{id:"tfc:shellfish",amount:1,freshness:100},fluidId:"tfc:brine",fluidAmount:125,sealed:true});
 assert.equal(findBarrelRecipe(brine)?.id,"tfc:brine_food");
 const pickled=createBarrelState({item:{id:"tfc:shellfish",amount:1,freshness:100,traits:["brined"]},fluidId:"tfc:vinegar",fluidAmount:125,sealed:true});
 assert.equal(findBarrelRecipe(pickled)?.id,"tfc:pickle_food");
});


const barrelRuntime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
test("barrel contents continue aging while stored and sealed storage applies its preservation rate",()=>{
 assert.match(barrelRuntime,/function advanceBarrelFoodFreshness\(state,block,nowTick\)/);
 assert.match(barrelRuntime,/for\(const item of \[state\.item,state\.output\]\)/);
 assert.match(barrelRuntime,/baseDecayPerHour:FOOD_DECAY_PROFILES\[item\.id\]\*\(state\.sealed\?0\.5:1\)/);
 assert.match(barrelRuntime,/item\.id="tfc:spoiled_food"/);
 assert.match(barrelRuntime,/item\.freshnessTick=nowTick/);
});
test("barrel interaction advances freshness before displaying or changing contents",()=>{
 assert.match(barrelRuntime,/let state=advanceBarrelState\(createBarrelState\(readWorldState\(key,\{\}\)\),now\);\s*advanceBarrelFoodFreshness\(state,block,now\);\s*if\(!writeWorldState\(key,state\)\)/);
 assert.match(barrelRuntime,/writeStackFreshness\(\[\],collected\.output\.freshness,now\)/);
 assert.match(barrelRuntime,/writeStackFreshness\(\[\],removed\.item\.freshness,now\)/);
});
