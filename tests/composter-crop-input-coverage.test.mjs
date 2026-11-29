import test from "node:test";
import assert from "node:assert/strict";
import { getStationRecipes } from "../packs/behavior_pack/scripts/core/processing-recipes.mjs";

test("every harvested vegetable crop has a high-green compost recipe",()=>{
 const vegetableHarvests=["tfc:beet","tfc:cabbage","tfc:carrot","tfc:garlic","tfc:onion","tfc:squash","tfc:potato","tfc:lentils","tfc:soybean","tfc:peanuts","tfc:cassava","tfc:green_beans","tfc:pumpkin","tfc:tomato","tfc:green_bell_pepper","tfc:radish"];
 const recipes=getStationRecipes("composter");
 for(const item of vegetableHarvests){
  const recipe=recipes.find(r=>r.inputs[item]===4&&r.inputs["minecraft:oak_leaves"]===16);
  assert.ok(recipe,item+" must be accepted as green compost material");
  assert.deepEqual(recipe.outputs,{"tfc:compost":1});
  assert.equal(recipe.durationTicks,240000);
 }
});

test("grain crops use the medium-green eight-item compost contribution",()=>{
 const grainHarvests=["tfc:grain","tfc:maize","tfc:barley","tfc:oat","tfc:rye","tfc:rice"];
 const recipes=getStationRecipes("composter");
 for(const item of grainHarvests){
  assert.ok(recipes.some(r=>r.inputs[item]===8&&r.inputs["minecraft:oak_leaves"]===16),item);
 }
});
