import test from "node:test";
import assert from "node:assert/strict";
import {
 addBarrelFluid,addBarrelItem,advanceBarrelState,collectBarrelFluid,collectBarrelOutput,createBarrelState,removeBarrelItem,
 findBarrelRecipe,startBarrelJob,toggleBarrelSeal
} from "../packs/behavior_pack/scripts/core/barrel-service.mjs";

test("barrel accepts compatible fluid up to 1000 mB",()=>{
 let state=addBarrelFluid(createBarrelState(),"tfc:brine",250).state;
 assert.equal(state.fluidId,"tfc:brine");
 assert.equal(state.fluidAmount,250);
 assert.equal(addBarrelFluid(state,"tfc:vinegar",125).reason,"different_fluid");
 assert.equal(addBarrelFluid(state,"tfc:brine",800).reason,"full");
});

test("saltwater and vinegar create brine only at the exact 9:1 ratio",()=>{
 const saltFirst=addBarrelFluid(createBarrelState({fluidId:"tfc:salt_water",fluidAmount:450}),"tfc:vinegar",50);
 assert.equal(saltFirst.ok,true);
 assert.equal(saltFirst.mixed,true);
 assert.equal(saltFirst.state.fluidId,"tfc:brine");
 assert.equal(saltFirst.state.fluidAmount,500);
 const vinegarFirst=addBarrelFluid(createBarrelState({fluidId:"tfc:vinegar",fluidAmount:50}),"tfc:salt_water",450);
 assert.equal(vinegarFirst.ok,true);
 assert.equal(vinegarFirst.state.fluidId,"tfc:brine");
 assert.equal(vinegarFirst.state.fluidAmount,500);
 const wrong=addBarrelFluid(createBarrelState({fluidId:"tfc:salt_water",fluidAmount:450}),"tfc:vinegar",40);
 assert.equal(wrong.ok,false);
 assert.equal(wrong.reason,"ratio");
 assert.equal(wrong.state.fluidAmount,450);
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
 const state=createBarrelState({item:{id:"tfc:vegetable",amount:1,traits:["brined"]},fluidId:"tfc:vinegar",fluidAmount:250,sealed:true});
 assert.equal(findBarrelRecipe(state).id,"tfc:pickle_food");
 const started=startBarrelJob(state,0);
 const finished=advanceBarrelState(started.state,3001);
 assert.deepEqual(finished.output.traits,["brined","pickled"]);
 assert.equal(finished.fluidAmount,125);
});

test("milk and vinegar produce curdled milk after twelve sealed hours",()=>{
 const state=createBarrelState({item:{id:"tfc:milk_bottle",amount:1},fluidId:"tfc:vinegar",fluidAmount:1,sealed:true});
 assert.equal(findBarrelRecipe(state).id,"tfc:curdle_milk");
 const started=startBarrelJob(state,0);
 const finished=advanceBarrelState(started.state,12001);
 assert.equal(finished.output.id,"tfc:curdled_milk_vessel");
});

test("cheese is made from curdled milk after twenty-four sealed hours",()=>{
 const state=createBarrelState({item:{id:"tfc:curdled_milk_vessel",amount:1},sealed:true});
 const started=startBarrelJob(state,1000);
 assert.equal(started.recipe.id,"tfc:make_cheese");
 const finished=advanceBarrelState(started.state,25001);
 assert.equal(finished.output.id,"tfc:cheese");
 assert.equal(finished.output.amount,1);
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

test("barrel processes the maximum valid matching item and fluid multiplier",()=>{
 let state=createBarrelState({item:{id:"tfc:raw_meat",amount:3},fluidId:"tfc:brine",fluidAmount:375});
 state=toggleBarrelSeal(state).state;
 const started=startBarrelJob(state,0);
 const finished=advanceBarrelState(started.state,3001);
 assert.equal(finished.item,null);
 assert.equal(finished.output.amount,3);
 assert.deepEqual(finished.output.traits,["brined"]);
 assert.equal(finished.fluidAmount,0);
});

test("sealed pickled food gains vinegar preservation and loses it when opened",()=>{
 let state=createBarrelState({item:{id:"tfc:vegetable",amount:1,traits:["brined","pickled"]},fluidId:"tfc:vinegar",fluidAmount:125});
 state=toggleBarrelSeal(state).state;
 assert.ok(state.item.traits.includes("preserved_in_vinegar"));
 state=toggleBarrelSeal(state).state;
 assert.ok(!state.item.traits.includes("preserved_in_vinegar"));
});

test("rotten food cannot enter brining or alcohol fermentation recipes",()=>{
 const rottenFruit=createBarrelState({item:{id:"tfc:fruit",amount:1,freshness:0},fluidId:"tfc:water",fluidAmount:500,sealed:true});
 assert.equal(findBarrelRecipe(rottenFruit),null);
 const rottenMeat=createBarrelState({item:{id:"tfc:raw_meat",amount:1,freshness:0},fluidId:"tfc:brine",fluidAmount:125,sealed:true});
 assert.equal(findBarrelRecipe(rottenMeat),null);
});
