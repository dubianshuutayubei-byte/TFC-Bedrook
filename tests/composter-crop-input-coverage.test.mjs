import test from "node:test";
import assert from "node:assert/strict";
import { classifyCompostInput } from "../packs/behavior_pack/scripts/core/composter-service.mjs";

test("harvested vegetables use high-green inputs except pumpkin, which is high-brown",()=>{
 const vegetables=["tfc:beet","tfc:cabbage","tfc:carrot","tfc:garlic","tfc:onion","tfc:squash","tfc:potato","tfc:lentils","tfc:soybean","tfc:peanuts","tfc:cassava","tfc:green_beans","tfc:tomato","tfc:green_bell_pepper","tfc:radish"];
 for(const item of vegetables)assert.deepEqual(classifyCompostInput(item),{type:"green",amount:4},item);
});

test("pumpkin and melon harvests use high-brown compost inputs",()=>{\n for(const item of ["tfc:pumpkin","tfc:melon"])assert.deepEqual(classifyCompostInput(item),{type:"brown",amount:4},item);\n});

test("grain crops provide medium-green compost contribution",()=>{
 const grains=["tfc:grain","tfc:maize","tfc:barley","tfc:oat","tfc:rye","tfc:rice"];
 for(const item of grains)assert.deepEqual(classifyCompostInput(item),{type:"green",amount:2},item);
});

test("rotten high-green items contribute half the normal amount",()=>{
 assert.deepEqual(classifyCompostInput("tfc:vegetable",{itemRotten:true}),{type:"green",amount:2});
});
