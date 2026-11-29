import test from "node:test";
import assert from "node:assert/strict";
import {
 addBarrelFluid,addBarrelItem,advanceBarrelState,collectBarrelFluid,collectBarrelOutput,
 createBarrelState,removeBarrelItem,findBarrelRecipe,startBarrelJob,toggleBarrelSeal
} from "../packs/behavior_pack/scripts/core/barrel-service.mjs";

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
 state=advanceBarrelState(state,3101);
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
 assert.deepEqual(finished.output.traits,["brined","pickled","preserved_in_vinegar"]);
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
 const finished=advanceBarrelState(started.state,28800);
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
 const finished=advanceBarrelState(started.state,3001);
 assert.equal(finished.item,null);
 assert.equal(finished.output.amount,3);
 assert.deepEqual(finished.output.traits,["brined"]);
 assert.equal(finished.fluidAmount,0);
});

test("vinegar preservation requires its own three-hour sealed recipe and is removed on opening",()=>{
 let state=createBarrelState({item:{id:"tfc:vegetable",amount:1,traits:["brined","pickled"]},fluidId:"tfc:vinegar",fluidAmount:125});
 state=toggleBarrelSeal(state).state;
 assert.ok(!state.item.traits.includes("preserved_in_vinegar"));
 const started=startBarrelJob(state,0);
 assert.equal(started.recipe.id,"tfc:preserved_in_vinegar");
 state=advanceBarrelState(started.state,3599);
 assert.ok(state.job);
 state=advanceBarrelState(state,3600);
 assert.ok(state.output.traits.includes("preserved_in_vinegar"));
 state=toggleBarrelSeal(state).state;
 assert.ok(!state.output.traits.includes("preserved_in_vinegar"));
});

test("rotten food cannot enter brining recipes",()=>{
 const rottenMeat=createBarrelState({item:{id:"tfc:raw_meat",amount:1,freshness:0},fluidId:"tfc:brine",fluidAmount:125,sealed:true});
 assert.equal(findBarrelRecipe(rottenMeat),null);
});

test("pickling does not grant vinegar preservation until the separate preservation recipe runs",()=>{
 const state=createBarrelState({item:{id:"tfc:vegetable",amount:1,traits:["brined"]},fluidId:"tfc:vinegar",fluidAmount:250,sealed:true});
 const started=startBarrelJob(state,0);
 const finished=advanceBarrelState(started.state,3001);
 assert.ok(finished.output.traits.includes("pickled"));
 assert.ok(!finished.output.traits.includes("preserved_in_vinegar"));
});

test("barrel processes jute, sugarcane and papyrus utility recipes",()=>{
 const recipes=[
  {item:"tfc:jute",fluid:200,output:"tfc:jute_fiber"},
  {item:"tfc:sugarcane",fluid:600,output:"minecraft:sugar"},
  {item:"tfc:papyrus",fluid:200,output:"tfc:soaked_papyrus_strip"}
 ];
 for(const recipe of recipes){
  const state=createBarrelState({item:{id:recipe.item,amount:1},fluidId:"tfc:water",fluidAmount:recipe.fluid,sealed:true});
  assert.ok(findBarrelRecipe(state),recipe.item);
  const started=startBarrelJob(state,0);
  const finished=advanceBarrelState(started.state,7200);
  assert.equal(finished.output.id,recipe.output,recipe.item);
 }
});

test("sealed barrel converts jute and sugarcane using official water ratios",()=>{
 let jute=createBarrelState({item:{id:"tfc:jute",amount:1},fluidId:"tfc:water",fluidAmount:200,sealed:true});
 const juteStart=startBarrelJob(jute,0);
 assert.equal(juteStart.recipe.id,"tfc:jute_fiber");
 jute=advanceBarrelState(juteStart.state,6001);
 assert.equal(jute.output.id,"tfc:jute_fiber");
 let sugar=createBarrelState({item:{id:"tfc:sugarcane",amount:1},fluidId:"tfc:water",fluidAmount:600,sealed:true});
 const sugarStart=startBarrelJob(sugar,0);
 assert.equal(sugarStart.recipe.id,"tfc:sugar");
 sugar=advanceBarrelState(sugarStart.state,6001);
 assert.equal(sugar.output.id,"minecraft:sugar");
});

test("oak and birch logs produce tannin in a sealed barrel",()=>{
 for(const log of ["minecraft:oak_log","minecraft:birch_log"]){
  const state=createBarrelState({item:{id:log,amount:1},fluidId:"tfc:water",fluidAmount:1000,sealed:true});
  const started=startBarrelJob(state,0);
  assert.equal(started.ok,true);
  const finished=advanceBarrelState(started.state,6001);
  assert.equal(finished.fluidId,"tfc:tannin");
  assert.equal(finished.fluidAmount,1000);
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
