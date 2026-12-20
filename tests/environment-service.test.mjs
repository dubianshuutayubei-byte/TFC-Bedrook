import test from "node:test";
import assert from "node:assert/strict";
import { getRainfallMm, normalizeDimensionId, normalizeWeather } from "../packs/behavior_pack/scripts/core/environment-service.mjs";

test("dimension identifiers from Bedrock normalize to stable keys",()=>{
  assert.equal(normalizeDimensionId("minecraft:overworld"),"overworld");
  assert.equal(normalizeDimensionId("overworld"),"overworld");
  assert.equal(normalizeDimensionId("minecraft:the_end"),"the_end");
});

test("weather values are normalized independent of capitalization",()=>{
  assert.equal(normalizeWeather("Rain"),"rain");
  assert.equal(normalizeWeather("THUNDER"),"thunder");
  assert.equal(normalizeWeather("Clear"),"clear");
});

test("only rain and thunder add soil rainfall",()=>{
  assert.equal(getRainfallMm("rain"),0.8);
  assert.equal(getRainfallMm("Thunder"),0.8);
  assert.equal(getRainfallMm("clear"),0);
  assert.equal(getRainfallMm("rain",1.25),1.25);
  assert.throws(()=>getRainfallMm("rain",-1),RangeError);
});

import { inferBiomeRainfallMultiplierFromBiomeId } from "../packs/behavior_pack/scripts/core/environment-service.mjs";
test("rainfall is scaled by biome-family precipitation",()=>{
 assert.equal(getRainfallMm("rain",0.8,inferBiomeRainfallMultiplierFromBiomeId("minecraft:desert")),0.12);
 assert.equal(getRainfallMm("thunder",0.8,inferBiomeRainfallMultiplierFromBiomeId("minecraft:jungle")),1.16);
 assert.equal(getRainfallMm("clear",0.8,1.5),0);
 assert.equal(inferBiomeRainfallMultiplierFromBiomeId("minecraft:plains"),1);
});


import { getBiomeAverageRainfallMm } from "../packs/behavior_pack/scripts/core/environment-service.mjs";
test("custom TFC biome rainfall fallbacks follow their representative vanilla families",()=>{
 assert.deepEqual([
  "tfc:collisional_mountains","tfc:old_mountains","tfc:rolling_hills","tfc:highlands",
  "tfc:plateau","tfc:mountains","tfc:glaciated_mountains","tfc:river"
 ].map(getBiomeAverageRainfallMm),[250,300,300,250,175,250,225,275]);
 assert.equal(getBiomeAverageRainfallMm("minecraft:desert"),75);
 assert.equal(getBiomeAverageRainfallMm("minecraft:forest"),300);
});

test("custom TFC soil rainfall multipliers resolve through their representative vanilla families",()=>{
 assert.deepEqual([
  "tfc:collisional_mountains","tfc:old_mountains","tfc:rolling_hills","tfc:highlands",
  "tfc:plateau","tfc:mountains","tfc:glaciated_mountains","tfc:river"
 ].map(inferBiomeRainfallMultiplierFromBiomeId),[1,1.1,1.1,1,0.55,1,0.8,1.05]);
});
