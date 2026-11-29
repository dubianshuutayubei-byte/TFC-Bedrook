import test from "node:test";
import assert from "node:assert/strict";
import {
 addBarrelFluid,addBarrelItem,advanceBarrelState,collectBarrelFluid,collectBarrelOutput,createBarrelState,removeBarrelItem,
 findBarrelRecipe,startBarrelJob,toggleBarrelSeal
} from "../packs/behavior_pack/scripts/core/barrel-service.mjs";

test("barrel accepts one item and compatible fluid up to 1000 mB",()=>{
 let state=createBarrelState();
 state=addBarrelItem(state,{id:"tfc:raw_meat",amount:1}).state;
 state=addBarrelFluid(state,"tfc:brine",250).state;
 assert.equal(state.item.id,"tfc:raw_meat");
 assert.equal(state.fluidAmount,250);
 assert.equal(addBarrelFluid(state,"tfc:vinegar",125).reason,"different_fluid");
 assert.equal(addBarrelFluid(state,"tfc:brine",800).reason,"full");
});

test("barrel requires sealing and completes brining after three TFC hours",()=>{
 let state=createBarrelState();
 state=addBarrelItem(state,{id:"tfc:raw_meat",amount:1}).state;
 state=addBarrelFluid(state,"tfc:brine",250).state;
 assert.equal(findBarrelRecipe(state).id,"tfc:brine_food");
 assert.equal(startBarrelJob(state,100).reason,"unsealed");
 state=toggleBarrelSeal(state).state;
 const started=startBarrelJob(state,100);
 assert.equal(started.ok,true);
 state=advanceBarrelState(started.state,3100);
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
 let state=createBarrelState({item:{id:"tfc:vegetable",amount:1,traits:["brined"]},fluidId:"tfc:vinegar",fluidAmount:250,sealed:true});
 assert.equal(findBarrelRecipe(state).id,"tfc:pickle_food");
 const started=startBarrelJob(state,0);
 state=advanceBarrelState(started.state,3001);
 assert.deepEqual(state.output.traits,["brined","pickled"]);
 assert.equal(state.fluidAmount,125);
});

test("fruit fermentation and vinegar curdling use dedicated sealed recipes",()=>{
 let state=createBarrelState({item:{id:"tfc:fruit",amount:1},fluidId:"tfc:water",fluidAmount:500,sealed:true});
 assert.equal(findBarrelRecipe(state).id,"tfc:ferment_fruit");
 let started=startBarrelJob(state,0);
 state=advanceBarrelState(started.state,60001);
 assert.equal(state.output.id,"tfc:alcohol_vessel");
 state=createBarrelState({item:{id:"tfc:milk_bottle",amount:1},fluidId:"tfc:vinegar",fluidAmount:1,sealed:true});
 assert.equal(findBarrelRecipe(state).id,"tfc:curdle_milk");
 started=startBarrelJob(state,0);
 state=advanceBarrelState(started.state,12001);
 assert.equal(state.output.id,"tfc:curdled_milk_vessel");
});

test("cheese production consumes curdled milk and preserves output until collected",()=>{
 let state=createBarrelState({item:{id:"tfc:curdled_milk_vessel",amount:1},sealed:true});
 const started=startBarrelJob(state,1000);
 assert.equal(started.recipe.id,"tfc:make_cheese");
 state=advanceBarrelState(started.state,25001);
 assert.equal(state.output.id,"tfc:cheese");
 assert.equal(collectBarrelOutput(state).output.id,"tfc:cheese");
});

test("barrel state sanitizes invalid item and fluid records",()=>{
 const state=createBarrelState({item:{id:"bad",amount:-1},fluidId:"wrong",fluidAmount:3000,sealed:true});
 assert.equal(state.item,null);
 assert.equal(state.fluidAmount,0);
 assert.equal(state.sealed,true);
});

test("remaining barrel fluid can be recovered after opening",()=>{
 let state=createBarrelState({fluidId:"tfc:vinegar",fluidAmount:125,sealed:false});
 const result=collectBarrelFluid(state);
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

test("barrel stacks matching input items and processes one unit without duplication",()=>{
 let state=createBarrelState();
 state=addBarrelItem(state,{id:"tfc:raw_meat",amount:3}).state;
 state=addBarrelFluid(state,"tfc:brine",375).state;
 assert.equal(state.item.amount,3);
 state=toggleBarrelSeal(state).state;
 const started=startBarrelJob(state,0);
 state=advanceBarrelState(started.state,3001);
 assert.equal(state.item.amount,2);
 assert.equal(state.output.amount,1);
 assert.deepEqual(state.output.traits,["brined"]);
 assert.equal(state.fluidAmount,250);
});

test("vinegar is produced from fruit and alcohol, not from an alcohol vessel as an item",()=>{
 let state=createBarrelState({item:{id:"tfc:fruit",amount:1},fluidId:"tfc:alcohol",fluidAmount:250,sealed:true});
 assert.equal(findBarrelRecipe(state).id,"tfc:make_vinegar");
 const started=startBarrelJob(state,10);
 state=advanceBarrelState(started.state,6011);
 assert.equal(state.output.id,"tfc:vinegar_vessel");
 assert.equal(state.fluidAmount,0);
});

test("sealed pickled food gains vinegar preservation and loses it when opened",()=>{
 let state=createBarrelState({item:{id:"tfc:vegetable",amount:1,traits:["brined","pickled"]},fluidId:"tfc:vinegar",fluidAmount:125});
 state=toggleBarrelSeal(state).state;
 assert.ok(state.item.traits.includes("preserved_in_vinegar"));
 state=toggleBarrelSeal(state).state;
 assert.ok(!state.item.traits.includes("preserved_in_vinegar"));
});


test("TFC brine is mixed from saltwater and vinegar at a 9:1 ratio",()=>{
 let state=addBarrelFluid(createBarrelState(),"tfc:salt_water",450).state;
 const mixed=addBarrelFluid(state,"tfc:vinegar",50);
 assert.equal(mixed.ok,true);
 assert.equal(mixed.mixed,true);
 assert.equal(mixed.state.fluidId,"tfc:brine");
 assert.equal(mixed.state.fluidAmount,500);
 const invalid=addBarrelFluid(createBarrelState({fluidId:"tfc:salt_water",fluidAmount:450}),"tfc:vinegar",40);
 assert.equal(invalid.ok,false);
 assert.equal(invalid.reason,"ratio");
 const reverse=addBarrelFluid(createBarrelState({fluidId:"tfc:vinegar",fluidAmount:50}),"tfc:salt_water",450);
 assert.equal(reverse.state.fluidId,"tfc:brine");
 assert.equal(reverse.state.fluidAmount,500);
});

test("fruit and melon can both ferment into alcohol vessel output",()=>{
 for(const id of ["tfc:fruit","tfc:melon"]){
  const state=createBarrelState({item:{id,amount:1},fluidId:"tfc:water",fluidAmount:500,sealed:true});
  assert.equal(findBarrelRecipe(state).id,"tfc:ferment_fruit");
 }
});
