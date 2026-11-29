import test from "node:test";
import assert from "node:assert/strict";
import { classifyCompostInput } from "../packs/behavior_pack/scripts/core/composter-service.mjs";

test("every harvested vegetable crop is a high-green compost input",()=>{
 const vegetables=["tfc:beet","tfc:cabbage","tfc:carrot","tfc:garlic","tfc:onion","tfc:squash","tfc:potato","tfc:lentils","tfc:soybean","tfc:peanuts","tfc:cassava","tfc:green_beans","tfc:pumpkin","tfc:tomato","tfc:green_bell_pepper","tfc:red_bell_pepper","tfc:yellow_bell_pepper","tfc:radish"];
 for(const item of vegetables)assert.deepEqual(classifyCompostInput(item),{type:"green",amount:4},item);
});

test("grain crops provide medium-green compost contribution",()=>{
 const grains=["tfc:grain","tfc:maize","tfc:barley","tfc:oat","tfc:rye","tfc:rice"];
 for(const item of grains)assert.deepEqual(classifyCompostInput(item),{type:"green",amount:2},item);
});

test("rotten high-green items contribute half the normal amount",()=>{
 assert.deepEqual(classifyCompostInput("tfc:vegetable",{itemRotten:true}),{type:"green",amount:2});
});
