import test from "node:test";
import assert from "node:assert/strict";
import {
 getOreProcessingProfile,getOreDropItemId,getOreMetalProduct,
 getOreRegisteredItemIds,getOreProcessingCatalog
} from "../packs/behavior_pack/scripts/core/ore-processing-service.mjs";

test("official TFC ore catalogue covers all 32 Ore enum entries",()=>{
 const catalog=getOreProcessingCatalog();
 assert.equal(catalog.length,32);
 assert.equal(new Set(catalog.map(x=>x.id)).size,32);
 assert.equal(getOreProcessingProfile("native_copper").type,"graded");
 assert.equal(getOreProcessingProfile("gypsum").type,"normal");
 assert.equal(getOreProcessingProfile("graphite").type,"normal_with_powder");
 assert.equal(getOreProcessingProfile("diamond").type,"gem");
 assert.equal(getOreProcessingProfile("halite").type,"item_only");
 assert.equal(getOreProcessingProfile("unknown"),null);
});

test("graded ore block drops preserve poor normal rich item identity",()=>{
 assert.equal(getOreDropItemId("native_copper","poor"),"tfc:ore/poor_native_copper");
 assert.equal(getOreDropItemId("native_copper","normal"),"tfc:ore/normal_native_copper");
 assert.equal(getOreDropItemId("native_copper","rich"),"tfc:ore/rich_native_copper");
 assert.equal(getOreDropItemId("native_copper","excellent"),null);
});

test("normal and gem ores use official TFC item registry paths",()=>{
 assert.equal(getOreDropItemId("gypsum"),"tfc:ore/gypsum");
 assert.equal(getOreDropItemId("diamond"),"tfc:ore/diamond");
 assert.equal(getOreDropItemId("halite"),null);
});

test("metal-bearing ores map to official smelting metal families",()=>{
 assert.equal(getOreMetalProduct("native_copper"),"copper");
 assert.equal(getOreMetalProduct("malachite"),"copper");
 assert.equal(getOreMetalProduct("hematite"),"cast_iron");
 assert.equal(getOreMetalProduct("cassiterite"),"tin");
 assert.equal(getOreMetalProduct("sphalerite"),"zinc");
 assert.equal(getOreMetalProduct("gypsum"),null);
});

test("registered item enumeration respects grade and powder classifications",()=>{
 assert.deepEqual(getOreRegisteredItemIds("native_gold"),[
  "tfc:ore/poor_native_gold","tfc:ore/normal_native_gold","tfc:ore/rich_native_gold","tfc:powder/native_gold"
 ]);
 assert.deepEqual(getOreRegisteredItemIds("amethyst"),["tfc:ore/amethyst","tfc:gem/amethyst","tfc:powder/amethyst"]);
 assert.deepEqual(getOreRegisteredItemIds("halite"),["tfc:ore/halite"]);
});

import { getOreSmallPieceItemId } from "../packs/behavior_pack/scripts/core/ore-processing-service.mjs";

test("small ore pieces match the official TFC small_ore_pieces tag",()=>{
 assert.equal(getOreSmallPieceItemId("native_copper"),"tfc:ore/small_native_copper");
 assert.equal(getOreSmallPieceItemId("tetrahedrite"),"tfc:ore/small_tetrahedrite");
 assert.equal(getOreSmallPieceItemId("gypsum"),null);
 assert.equal(getOreSmallPieceItemId("halite"),null);
});

import { getOreBlockDropItemId } from "../packs/behavior_pack/scripts/core/ore-processing-service.mjs";

test("ore block identifiers resolve to the correct source ore item drop",()=>{
 assert.equal(getOreBlockDropItemId("tfc:ore/poor_native_copper/granite"),"tfc:ore/poor_native_copper");
 assert.equal(getOreBlockDropItemId("tfc:ore/rich_native_gold/basalt"),"tfc:ore/rich_native_gold");
 assert.equal(getOreBlockDropItemId("tfc:ore/diamond/granite"),"tfc:ore/diamond");
 assert.equal(getOreBlockDropItemId("tfc:rock/raw/granite"),null);
 assert.equal(getOreBlockDropItemId("tfc:ore/poor_native_copper"),null);
});


import { readFileSync } from "node:fs";
import { getOreHeatingProfile, getOreHeatingProfiles } from "../packs/behavior_pack/scripts/core/ore-processing-service.mjs";
const metalDatabase=JSON.parse(readFileSync(new URL("../packs/behavior_pack/data/metals.json",import.meta.url),"utf8"));

test("official TFC ore heating yields match small/poor/normal/rich source values",()=>{
 assert.deepEqual(
  ["small_ore_block","poor","normal","rich"].map(kind=>getOreHeatingProfile("native_copper",kind,metalDatabase).amountMb),
  [10,15,25,35]
 );
 assert.equal(getOreHeatingProfile("native_copper","normal",metalDatabase).fluidId,"tfc:metal/copper");
 assert.equal(getOreHeatingProfile("native_copper","normal",metalDatabase).temperatureC,1080);
 assert.equal(getOreHeatingProfile("hematite","rich",metalDatabase).metalId,"cast_iron");
 assert.equal(getOreHeatingProfile("hematite","rich",metalDatabase).temperatureC,1535);
 assert.equal(getOreHeatingProfile("gypsum","normal",metalDatabase),null);
 assert.equal(getOreHeatingProfile("native_copper","excellent",metalDatabase),null);
});

test("all 12 metal-bearing ores expose four heating yield profiles",()=>{
 const profiles=getOreHeatingProfiles(metalDatabase);
 assert.equal(profiles.length,48);
 assert.equal(new Set(profiles.map(x=>x.oreId+":"+x.sourceKind)).size,48);
 assert.ok(profiles.every(x=>x.amountMb>0&&x.temperatureC>0&&x.fluidId.startsWith("tfc:metal/")));
});

test("all 12 ore heating temperatures match TFC 1.21.x generated heating recipes",()=>{
 const expected={native_copper:1080,native_gold:1060,hematite:1535,native_silver:961,cassiterite:230,bismuthinite:270,garnierite:1453,malachite:1080,magnetite:1535,limonite:1535,sphalerite:420,tetrahedrite:1080};
 for(const [oreId,temperatureC] of Object.entries(expected)){
  for(const kind of ["small_ore_block","poor","normal","rich"]){
   assert.equal(getOreHeatingProfile(oreId,kind,metalDatabase).temperatureC,temperatureC,oreId+":"+kind);
  }
 }
});
