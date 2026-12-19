import test from "node:test";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
import { sampleTfcRegionalClimate } from "../packs/behavior_pack/scripts/core/climate-service.mjs";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  calculateCropYield, calculateCropNutrientSatisfaction, calculateCropTotalGrowthDelta, accumulateCropYieldQuality, advanceCropLifecycle, advanceCropNutrientCycle, canCropGrowAtLightLevel, canHarvestCrop, createSoilState, applyRegionalClimateToSoil, evaluateCropGrowth, applyNutrientUptake, applyFertilizer,
  advanceCropStage, advanceSoilHydration, calculateCropGrowthPoints,
  advanceSoilDay, applySoilCompost, inferSoilTypeFromBlockId, calculateEffectiveSoilHydration,
  advanceCropGrowthProgress, calculateCropGrowthAllocation, CROP_GROWTH_POINTS_PER_HOUR, applyCropNutrientEffects, getSoilFertilityMultiplier, calculateElapsedSoilHours, inferSoilFertilityClassFromBiomeId, evaluateCropPlantingConditions, resolveTwoBlockCropBreak
} from "../packs/behavior_pack/scripts/core/agriculture-service.mjs";

const wheat = {
  minTemperatureC: -7, maxTemperatureC: 22, minHydration: 15, maxHydration: 85,
  nutrientDemand: { nitrogen: 100 }
};

test("soil state is normalized and includes neutral default regional rainfall variance", () => {
  const soil=createSoilState({hydration:200});
  assert.equal(soil.hydration,100);
  assert.equal(soil.fertilityClass,"entisol");
  assert.equal(soil.rainfallVariance,0);
  assert.equal(createSoilState({rainfallVariance:0.65}).rainfallVariance,0.65);
  assert.equal(createSoilState({rainfallVariance:4}).rainfallVariance,1);
  assert.equal(createSoilState({rainfallVariance:-4}).rainfallVariance,-1);
});
test("soil fertility class validation accepts only own registered keys without Object.hasOwn", () => {
  for (const fertilityClass of ["entisol", "andisol", "fluvisol", "alfisol", "mollisol", "podzol", "aridisol", "oxisol"]) {
    assert.equal(createSoilState({ fertilityClass }).fertilityClass, fertilityClass);
  }
  for (const fertilityClass of ["toString", "constructor", "__proto__", "unknown", null]) {
    assert.equal(createSoilState({ fertilityClass }).fertilityClass, "entisol");
  }
});

test("regional climate is attached to soil only when explicit source values are supplied", () => {
  const base = createSoilState({ hydration: 42, nitrogen: 61 });
  assert.equal(base.annualRainfallMm, null);
  const enriched = applyRegionalClimateToSoil(base, { averageRainfall: 325, rainfallVariance: -0.4 });
  assert.equal(enriched.annualRainfallMm, 325);
  assert.equal(enriched.rainfallVariance, -0.4);
  assert.equal(enriched.hydration, 42);
  assert.equal(enriched.nitrogen, 61);
  assert.throws(() => applyRegionalClimateToSoil(base, { averageRainfall: 501, rainfallVariance: 0 }), RangeError);
  assert.throws(() => applyRegionalClimateToSoil(base, { averageRainfall: 200, rainfallVariance: 1.1 }), RangeError);
});
test("regional climate sampler output can initialize persistent soil climate without guessed values", () => {
  const climate = sampleTfcRegionalClimate({
    x: 4096, z: 8192, seed: 77,
    temperatureScale: 0, temperatureConstant: 0,
    rainfallScale: 0, rainfallConstant: 0,
    isLand: false, noiseEnabled: false
  });
  assert.ok(climate.averageRainfall >= 0 && climate.averageRainfall <= 500);
  assert.ok(climate.rainfallVariance >= -1 && climate.rainfallVariance <= 1);
  const soil = applyRegionalClimateToSoil(createSoilState({ hydration: 37 }), climate);
  assert.equal(soil.annualRainfallMm, climate.averageRainfall);
  assert.equal(soil.rainfallVariance, climate.rainfallVariance);
  assert.equal(soil.hydration, 37);
});
test("crop growth requires climate and hydration but depleted nutrients only slow it", () => {
  const healthy=evaluateCropGrowth(wheat,{temperatureC:20},{hydration:60,nitrogen:100});
  const depleted=evaluateCropGrowth(wheat,{temperatureC:20},{hydration:60,nitrogen:0});
  assert.equal(healthy.suitable,true);
  assert.equal(depleted.suitable,true);
  assert.ok(healthy.growthMultiplier>depleted.growthMultiplier);
  assert.equal(evaluateCropGrowth(wheat,{temperatureC:40},{hydration:60,nitrogen:100}).suitable,false);
  assert.equal(evaluateCropGrowth(wheat,{temperatureC:20},{hydration:5,nitrogen:100}).suitable,false);
});
test("fertilizer and uptake change only selected nutrients", () => {
  const soil=applyNutrientUptake({nitrogen:50},"nitrogen",10);
  assert.equal(soil.nitrogen,40);
  assert.equal(applyFertilizer(soil,{phosphorus:20}).phosphorus,70);
});
test("growth points advance stages with remainder", () => {
  assert.deepEqual(advanceCropStage(1,5,240),{stage:3,remainder:40,mature:false});
});
test("TFC hydration modifiers use fixed nearby water and substrate multipliers",()=>{
  assert.equal(calculateEffectiveSoilHydration({hydration:30,soilType:"loam"},{nearbyFreshWater:true}),70);
  assert.equal(calculateEffectiveSoilHydration({hydration:80,soilType:"sand"}),40);
  assert.equal(calculateEffectiveSoilHydration({hydration:80,soilType:"gravel"}),40);
  assert.equal(calculateEffectiveSoilHydration({hydration:80,soilType:"sand"},{nearbyFreshWater:true}),60);
  assert.equal(calculateEffectiveSoilHydration({hydration:60,soilType:"clay"}),100);
  assert.equal(calculateEffectiveSoilHydration({hydration:20,soilType:"clay"},{nearbyFreshWater:true}),100);
  assert.equal(calculateEffectiveSoilHydration({hydration:30,soilType:"clay"},{nearbyFreshWater:true}),100);
  assert.equal(calculateEffectiveSoilHydration({hydration:30,soilType:"loam"}),30);
});

test("rain replenishes soil and evaporation reduces it",()=>{
  assert.equal(advanceSoilHydration({hydration:40},4,{rainfallMm:10,evaporationPerHour:1}).hydration,46);
  assert.equal(advanceSoilHydration({hydration:40},4,{evaporationPerHour:1,shadeFactor:0.5}).hydration,38);
});
test("growth points depend on elapsed time and suitable conditions", () => {
  const result=calculateCropGrowthPoints(wheat,{temperatureC:20},{hydration:60,nitrogen:60},10);
  assert.equal(result.suitable,true);
  assert.ok(result.growthPoints>0);
  assert.equal(calculateCropGrowthPoints(wheat,{temperatureC:40},{hydration:60,nitrogen:60},10).growthPoints,0);
});
test("soil loses moisture and nutrients over time but rainfall restores hydration",()=>{
  const next=advanceSoilDay({hydration:40,nitrogen:50},{rainfallMm:5,evaporation:2,nutrientLeaching:1});
  assert.equal(next.hydration,43);
  assert.equal(next.nitrogen,49);
});
test("compost replenishes nitrogen and potassium with no phosphorus",()=>{
  const next=applySoilCompost({nitrogen:10,phosphorus:10,potassium:10});
  assert.equal(next.nitrogen,30);
  assert.equal(next.phosphorus,10);
  assert.equal(next.potassium,30);
});
test("substrate inference remains separate from fertility class", () => {
  assert.equal(inferSoilTypeFromBlockId("minecraft:clay"),"clay");
  assert.equal(inferSoilTypeFromBlockId("minecraft:sand"),"sand");
  assert.equal(inferSoilTypeFromBlockId("minecraft:red_sand"),"sand");
  assert.equal(inferSoilTypeFromBlockId("minecraft:gravel"),"gravel");
  assert.equal(inferSoilTypeFromBlockId("minecraft:mud"),"silt");
  assert.equal(inferSoilTypeFromBlockId("minecraft:grass_block"),"loam");
  assert.equal(inferSoilTypeFromBlockId("minecraft:unknown"),"loam");
});
test("crop growth progress accumulates proportionally before advancing a stage", () => {
  const first=advanceCropGrowthProgress(0,1);
  assert.deepEqual(first,{progress:25,stageAdvanced:false,stagesAdvanced:0});
  const second=advanceCropGrowthProgress(first.progress,0.5);
  assert.deepEqual(second,{progress:37.5,stageAdvanced:false,stagesAdvanced:0});
  assert.deepEqual(advanceCropGrowthProgress(80,1),{progress:5,stageAdvanced:true,stagesAdvanced:1});
  assert.deepEqual(advanceCropGrowthProgress(20,0),{progress:20,stageAdvanced:false,stagesAdvanced:0});
});
test("soil fertility classes scale fertilizer effectiveness only",()=>{
  const poor=applyFertilizer({fertilityClass:"oxisol",nitrogen:0},{nitrogen:10});
  const rich=applyFertilizer({fertilityClass:"mollisol",nitrogen:0},{nitrogen:10});
  assert.equal(poor.nitrogen,8);
  assert.equal(rich.nitrogen,12);
  assert.equal(getSoilFertilityMultiplier({fertilityClass:"entisol"}),1);
});
test("all eight TFC soil fertility classes use official fertilizer and crop-recharge multipliers",()=>{
 const expected={entisol:1,andisol:1.1,fluvisol:1.1,alfisol:1.1,mollisol:1.2,podzol:0.9,aridisol:0.9,oxisol:0.8};
 for(const [fertilityClass,multiplier] of Object.entries(expected)){
  assert.equal(getSoilFertilityMultiplier({fertilityClass}),multiplier,fertilityClass);
 }
 const baseline=evaluateCropGrowth(wheat,{temperatureC:15},{hydration:50,nitrogen:50,fertilityClass:"entisol"});
 for(const fertilityClass of Object.keys(expected)){
  const result=evaluateCropGrowth(wheat,{temperatureC:15},{hydration:50,nitrogen:50,fertilityClass});
  assert.equal(result.growthMultiplier,baseline.growthMultiplier,"soil class must not directly change crop growth rate");
 }
 const enriched=advanceCropNutrientCycle(
  {nitrogen:20,fertilityClass:"mollisol"},
  {nutrientDemand:{},nutrientEffects:{nitrogen:1}},
  0,1
 );
 assert.ok(Math.abs(enriched.soil.nitrogen-20.36)<1e-10,"mollisol must apply its 20% multiplier to crop nutrient recharge");
});

test("crop nutrient effects consume and replenish NPK by crop profile",()=>{
  const wheatSoil=applyCropNutrientEffects({nitrogen:50,phosphorus:50,potassium:50},{nitrogen:-2,phosphorus:1,potassium:1},1);
  assert.deepEqual([wheatSoil.nitrogen,wheatSoil.phosphorus,wheatSoil.potassium],[48,51,51]);
  const potatoSoil=applyCropNutrientEffects({nitrogen:50,phosphorus:50,potassium:50},{nitrogen:-1,phosphorus:-1,potassium:-1},1);
  assert.deepEqual([potatoSoil.nitrogen,potatoSoil.phosphorus,potatoSoil.potassium],[49,49,49]);
});

test("biome proxies infer TFC soil fertility classes",()=>{
 assert.equal(inferSoilFertilityClassFromBiomeId("minecraft:basalt_deltas"),"andisol");
 assert.equal(inferSoilFertilityClassFromBiomeId("minecraft:river"),"fluvisol");
 assert.equal(inferSoilFertilityClassFromBiomeId("minecraft:forest"),"alfisol");
 assert.equal(inferSoilFertilityClassFromBiomeId("minecraft:snowy_plains"),"mollisol");
 assert.equal(inferSoilFertilityClassFromBiomeId("minecraft:taiga"),"podzol");
 assert.equal(inferSoilFertilityClassFromBiomeId("minecraft:desert"),"aridisol");
 assert.equal(inferSoilFertilityClassFromBiomeId("minecraft:jungle"),"oxisol");
 assert.equal(inferSoilFertilityClassFromBiomeId("minecraft:plains"),"entisol");
});

test("soil fertility boosts nutrient replenishment but not crop nutrient consumption",()=>{
 const rich=applyCropNutrientEffects({fertilityClass:"mollisol",nitrogen:50,phosphorus:50},{nitrogen:-2,phosphorus:1},1);
 assert.equal(rich.nitrogen,48);
 assert.equal(rich.phosphorus,51.2);
 const poor=applyCropNutrientEffects({fertilityClass:"oxisol",potassium:50},{potassium:1},1);
 assert.equal(poor.potassium,50.8);
});

test("soil state preserves a bounded regional rainfall multiplier",()=>{
 assert.equal(createSoilState({rainfallMultiplier:1.45}).rainfallMultiplier,1.45);
 assert.equal(createSoilState({rainfallMultiplier:9}).rainfallMultiplier,2);
 assert.equal(createSoilState({rainfallMultiplier:-1}).rainfallMultiplier,0);
});



test("zero-demand crops use the TFC 30% baseline nutrient supply efficiency",()=>{
 const result=advanceCropNutrientCycle(
  {nitrogen:0,phosphorus:0,potassium:0},
  {nutrientDemand:{},nutrientEffects:{nitrogen:1}},
  1,1,{},
 );
 assert.equal(result.satisfaction,0);
 assert.equal(result.soil.nitrogen,0.3);
});
test("zero-demand crop yield satisfaction follows the TFC growth rule",()=>{
 assert.equal(calculateCropNutrientSatisfaction(0,0,1,1),0);
 assert.equal(calculateCropNutrientSatisfaction(0,0,0,0),1);
 assert.equal(calculateCropYield(3,calculateCropNutrientSatisfaction(0,0,1,1)),1);
 assert.equal(calculateCropYield(3,calculateCropNutrientSatisfaction(0,0,0,0)),3);
});
test("crop harvest yield reflects the weakest nutrient sufficiency",()=>{
 assert.equal(calculateCropYield(3,1),3);
 assert.equal(calculateCropYield(3,0.5),1);
 assert.equal(calculateCropYield(3,0),1);
 assert.equal(calculateCropYield(2,0),1);
 assert.equal(calculateCropYield(3,2),3);
});


test("crop planting requirements are checked before seed consumption", () => {
  assert.deepEqual(evaluateCropPlantingConditions({}, { availableSpace: 1 }), {
    suitable: true, failures: [], requiredSpace: 1
  });
  assert.deepEqual(evaluateCropPlantingConditions({ twoBlock: true }, { availableSpace: 1 }), {
    suitable: false, failures: ["insufficient_space"], requiredSpace: 2
  });
  assert.deepEqual(evaluateCropPlantingConditions({ requiresWater: true, supportRequired: true }, {
    availableSpace: 1, hasFreshWater: false, hasSupport: false
  }), {
    suitable: false, failures: ["fresh_water_required", "support_required"], requiredSpace: 1
  });
  assert.equal(evaluateCropPlantingConditions({ requiresWater: true }, {
    availableSpace: 1, hasFreshWater: true
  }).suitable, true);
  assert.equal(evaluateCropPlantingConditions({ supportRequired: true }, {
    availableSpace: 1, hasSupport: true
  }).suitable, true);
});

test("all 29 crop profiles follow the correct harvest readiness lifecycle",()=>{
 assert.equal(Object.keys(CROP_PROFILES).length,29);
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  const specialModes=[profile.spreading===true,profile.pickable===true].filter(Boolean).length;
  assert.ok(specialModes<=1,cropId+" cannot be both spreading and pickable");
  if(profile.spreading===true){
   assert.equal(canHarvestCrop(profile,3),false,cropId+" fruiting parent must not be directly harvested");
   assert.equal(canHarvestCrop(profile,2),false,cropId+" fruiting parent must not be harvested before maturity");
  }else if(profile.pickable===true){
   assert.equal(canHarvestCrop(profile,1),false,cropId+" pickable crop must not yield before stage 2");
   assert.equal(canHarvestCrop(profile,2),true,cropId+" pickable crop must yield from stage 2");
   assert.equal(canHarvestCrop(profile,3),true,cropId+" pickable crop must remain harvestable at stage 3");
  }else{
   assert.equal(canHarvestCrop(profile,2),false,cropId+" standard crop must not yield before stage 3");
   assert.equal(canHarvestCrop(profile,3),true,cropId+" standard crop must yield at stage 3");
  }
 }
});

test("all crop nutrient profiles use consistent NPK demand and soil-effect directions",()=>{
 const nutrients=["nitrogen","phosphorus","potassium"];
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  for(const [nutrient,demand] of Object.entries(profile.nutrientDemand??{})){
   assert.ok(nutrients.includes(nutrient),cropId+" has an unsupported nutrient demand");
   assert.ok(Number.isFinite(demand)&&demand>0,cropId+" "+nutrient+" demand must be positive");
  }
  for(const [nutrient,effect] of Object.entries(profile.nutrientEffects??{})){
   assert.ok(nutrients.includes(nutrient),cropId+" has an unsupported soil nutrient effect");
   assert.ok(Number.isFinite(effect)&&effect>=-1&&effect<=1,cropId+" "+nutrient+" soil effect must be finite and normalized");
   if(effect<0)assert.ok((profile.nutrientDemand?.[nutrient]??0)>0,cropId+" negative "+nutrient+" effect must have matching uptake demand");
   if(effect>0)assert.equal(profile.nutrientDemand?.[nutrient]??0,0,cropId+" positive "+nutrient+" effect must not also consume that nutrient");
  }
 }
});

test("every two-block crop profile requires two clear planting spaces",()=>{
 const twoBlockCrops=Object.entries(CROP_PROFILES).filter(([,profile])=>profile.twoBlock===true);
 assert.ok(twoBlockCrops.length>0);
 for(const [cropId,profile] of twoBlockCrops){
  assert.deepEqual(evaluateCropPlantingConditions(profile,{availableSpace:1,hasFreshWater:true,hasSupport:true}),{
   suitable:false,failures:["insufficient_space"],requiredSpace:2
  },cropId+" must reject a one-block planting gap");
  assert.deepEqual(evaluateCropPlantingConditions(profile,{availableSpace:2,hasFreshWater:true,hasSupport:true}),{
   suitable:true,failures:[],requiredSpace:2
  },cropId+" must accept a two-block planting gap");
 }
});

test("water-dependent and trellis-dependent crop requirements match the crop catalogue",()=>{
 const waterCrops=Object.entries(CROP_PROFILES).filter(([,profile])=>profile.requiresWater===true).map(([id])=>id).sort();
 const supportCrops=Object.entries(CROP_PROFILES).filter(([,profile])=>profile.supportRequired===true).map(([id])=>id).sort();
 assert.deepEqual(waterCrops,["rice"]);
 assert.deepEqual(supportCrops,["green_beans","tomato"]);
 for(const cropId of supportCrops){
  assert.equal(CROP_PROFILES[cropId].twoBlock,true,cropId+" trellis crop must use a two-block growth space");
 }
 assert.equal(evaluateCropPlantingConditions(CROP_PROFILES.rice,{availableSpace:1,hasFreshWater:false}).failures.includes("fresh_water_required"),true);
 assert.equal(evaluateCropPlantingConditions(CROP_PROFILES.rice,{availableSpace:1,hasFreshWater:true}).suitable,true);
 for(const cropId of supportCrops){
  assert.equal(evaluateCropPlantingConditions(CROP_PROFILES[cropId],{availableSpace:2,hasSupport:false}).failures.includes("support_required"),true,cropId+" must reject missing trellis");
  assert.equal(evaluateCropPlantingConditions(CROP_PROFILES[cropId],{availableSpace:2,hasSupport:true}).suitable,true,cropId+" must accept adjacent trellis");
 }
});

test("soil elapsed time uses the in-game clock and safely handles first update or clock rollback",()=>{
 assert.equal(calculateElapsedSoilHours(null,5000),0);
 assert.equal(calculateElapsedSoilHours(1000,3500),2.5);
 assert.equal(calculateElapsedSoilHours(4000,3000),0);
});
test("soil state preserves the last in-game update tick across serialization",()=>{
 assert.equal(createSoilState({lastUpdateGameTick:12345}).lastUpdateGameTick,12345);
 assert.equal(createSoilState({lastUpdateGameTick:-1}).lastUpdateGameTick,0);
 assert.equal(createSoilState({}).lastUpdateGameTick,null);
});

test("crop progress carries every completed stage and keeps only the fractional remainder",()=>{
 const result=advanceCropGrowthProgress(20,1,380);
 assert.deepEqual(result,{progress:0,stageAdvanced:true,stagesAdvanced:4});
 const cappedRuntimeStage=Math.min(3,1+result.stagesAdvanced);
 assert.equal(cappedRuntimeStage,3);
});

test("harvest readiness is re-evaluated from the live crop stage",()=>{
 const normal={};
 const pickable={pickable:true};
 const spreading={spreading:true};
 assert.equal(canHarvestCrop(normal,2),false);
 assert.equal(canHarvestCrop(normal,3),true);
 assert.equal(canHarvestCrop(normal,0),false);
 assert.equal(canHarvestCrop(pickable,1),false);
 assert.equal(canHarvestCrop(pickable,2),true);
 assert.equal(canHarvestCrop(spreading,3),false);
});

test("crop yield uses TFC's 20-100 percent range and growth-weighted nutrient satisfaction",()=>{
 assert.equal(calculateCropYield(5,0),1);
 assert.equal(calculateCropYield(5,0.5),3);
 assert.equal(calculateCropYield(5,1),5);
 const first=accumulateCropYieldQuality(1,0,0.25,10);
 assert.deepEqual(first,{quality:0.25,weight:10});
 const second=accumulateCropYieldQuality(first.quality,first.weight,1,30);
 assert.deepEqual(second,{quality:0.8125,weight:40});
 assert.deepEqual(accumulateCropYieldQuality(second.quality,second.weight,0,0),second);
});


test("TFC crop growth requires light level 12 while dark crops still consume nutrients and accumulate expiry",()=>{
 assert.equal(canCropGrowAtLightLevel(12),true);
 assert.equal(canCropGrowAtLightLevel(15),true);
 for(const level of [0,1,11,undefined,null,NaN,Infinity])assert.equal(canCropGrowAtLightLevel(level),false);
 const darkGrowth=canCropGrowAtLightLevel(11)?1:0;
 assert.equal(darkGrowth,0);
 const darkExpiry=advanceCropLifecycle(0,24,{growing:true,healthy:true,totalGrowthDelta:24/576,growthDelta:darkGrowth});
 assert.equal(darkExpiry.expiry,24/576);
 assert.equal(darkExpiry.expired,false);
 const nutrientCycle=advanceCropNutrientCycle({nitrogen:50},{nutrientDemand:{nitrogen:100},nutrientEffects:{nitrogen:-1}},24,0);
 assert.ok(nutrientCycle.soil.nitrogen<50,"dark crops continue consuming NPK while alive");
});

test("crop climate separates active growth from the wider survival band",()=>{
 const marginal=evaluateCropGrowth(wheat,{temperatureC:23},{hydration:60,nitrogen:100});
 assert.equal(marginal.suitable,false);
 assert.equal(marginal.growing,false);
 assert.equal(marginal.healthy,true);
 const lethal=evaluateCropGrowth(wheat,{temperatureC:30},{hydration:60,nitrogen:100});
 assert.equal(lethal.healthy,false);
});

test("crop expiry accumulates while growth is blocked, continues after maturity, and kills outside survival climate",()=>{
 assert.deepEqual(advanceCropLifecycle(0,576,{growing:false,healthy:true}),{expiry:1,expired:false,expiryDelta:1});
 assert.deepEqual(advanceCropLifecycle(1,576,{growing:true,healthy:true,mature:true}),{expiry:2,expired:true,expiryDelta:1});
 assert.equal(advanceCropLifecycle(0,1,{growing:true,healthy:false}).expired,true);
 assert.equal(advanceCropLifecycle(1.9,576,{growing:false,healthy:true}).expiry,2);
});


test("crop NPK uptake is limited by soil stock and lifetime demand",()=>{
 const profile={nutrientDemand:{nitrogen:100,phosphorus:20},nutrientEffects:{nitrogen:-1,phosphorus:-0.2,potassium:0.3}};
 const first=advanceCropNutrientCycle({nitrogen:10,phosphorus:100,potassium:10},profile,30,0.25);
 assert.equal(first.consumed.nitrogen,10);
 assert.ok(first.consumed.phosphorus>0);
 assert.equal(first.soil.nitrogen,0);
 assert.equal(first.absorbed.nitrogen,10);
 assert.ok(first.soil.potassium>10);
 const refertilized=applyFertilizer(first.soil,{nitrogen:100});
 const second=advanceCropNutrientCycle(refertilized,profile,288,1,first.absorbed);
 assert.equal(second.absorbed.nitrogen,100);
 assert.equal(second.consumed.nitrogen,90);
 assert.equal(second.absorbed.phosphorus,20);
});

test("legume-style positive nutrient effects replenish soil according to soil grade and uptake satisfaction",()=>{
 const profile={nutrientDemand:{phosphorus:20,potassium:20},nutrientEffects:{nitrogen:0.8,phosphorus:-0.2,potassium:-0.2}};
 const normal=advanceCropNutrientCycle({nitrogen:20,phosphorus:100,potassium:100,fertilityClass:"entisol"},profile,288,0.5);
 const rich=advanceCropNutrientCycle({nitrogen:20,phosphorus:100,potassium:100,fertilityClass:"mollisol"},profile,288,0.5);
 assert.ok(normal.soil.nitrogen>20);
 assert.ok(rich.soil.nitrogen>normal.soil.nitrogen);
 assert.ok(Math.abs(advanceCropNutrientCycle({nitrogen:20,phosphorus:0,potassium:0},profile,288,0.5).soil.nitrogen-20.12)<1e-9);
});



test("official cover crops use zero nutrient satisfaction and the 30% baseline soil return",()=>{
 for(const cropId of ["alfalfa","canola","radish"]){
  const profile=CROP_PROFILES[cropId];
  const result=advanceCropNutrientCycle({nitrogen:0,phosphorus:0,potassium:0},profile,24,0.5);
  assert.equal(result.totalRequired,0,cropId+" has no nutrient demand");
  assert.equal(result.satisfaction,0,cropId+" zero-demand production baseline");
  assert.equal(calculateCropNutrientSatisfaction(result.totalAvailable,result.totalRequired,0.5,0.5),0,cropId+" yield satisfaction");
  assert.equal(calculateCropYield(3,result.satisfaction),1,cropId+" minimum harvest");
 }
});

test("zero-demand cover crops return nutrients at the official 30% baseline efficiency",()=>{
 const profile={nutrientDemand:{},nutrientEffects:{nitrogen:0.24,phosphorus:0.15,potassium:0.18}};
 const result=advanceCropNutrientCycle({nitrogen:20,phosphorus:30,potassium:40},profile,24,0.5);
 assert.equal(result.satisfaction,0);
 assert.ok(Math.abs(result.soil.nitrogen-20.036)<1e-9);
 assert.ok(Math.abs(result.soil.phosphorus-30.0225)<1e-9);
 assert.ok(Math.abs(result.soil.potassium-40.027)<1e-9);
});


test("zero-demand cover crops receive the official 30% nutrient return",()=>{
 const profile={nutrientDemand:{},nutrientEffects:{nitrogen:0.24,phosphorus:0.15,potassium:0.18}};
 const result=advanceCropNutrientCycle({nitrogen:20,phosphorus:30,potassium:40},profile,24,0.5);
 assert.equal(result.satisfaction,0);
 assert.ok(Math.abs(result.soil.nitrogen-20.036)<1e-9);
 assert.ok(Math.abs(result.soil.phosphorus-30.0225)<1e-9);
 assert.ok(Math.abs(result.soil.potassium-40.027)<1e-9);
});


test("crop yield satisfaction follows nutrient availability and growth state",()=>{
 assert.equal(calculateCropNutrientSatisfaction(10,20,0.5),0.5);
 assert.equal(calculateCropNutrientSatisfaction(30,20,0.5),1);
 assert.equal(calculateCropNutrientSatisfaction(0,20,0.5),0);
 assert.equal(calculateCropNutrientSatisfaction(0,0,0.5),0);
 assert.equal(calculateCropNutrientSatisfaction(0,0,0),1);
});


test("total crop growth delta includes the TFC nutrient uptake bonus",()=>{
 assert.equal(calculateCropTotalGrowthDelta(0.25,0,10),0.25);
 assert.equal(calculateCropTotalGrowthDelta(0.25,5,10),0.5);
 assert.equal(calculateCropTotalGrowthDelta(0.25,5,0),0.25);
 assert.equal(calculateCropTotalGrowthDelta(0,5,10),0.25);
});

test("yield satisfaction applies the total-growth to actual-growth ratio",()=>{
 assert.equal(calculateCropNutrientSatisfaction(10,20,0.5,1),1);
 assert.equal(calculateCropNutrientSatisfaction(5,20,0.5,1),0.5);
 assert.equal(calculateCropNutrientSatisfaction(10,20,0.5,0.5),0.5);
});


test("soil hydration clamps intense rainfall and long dry periods to physical bounds",()=>{
 assert.equal(advanceSoilHydration({hydration:95},24,{rainfallMm:1000,evaporationPerHour:0}).hydration,100);
 assert.equal(advanceSoilHydration({hydration:5},1000,{rainfallMm:0,evaporationPerHour:1}).hydration,0);
});

test("soil hydration ignores negative and non-finite environmental deltas",()=>{
 assert.equal(advanceSoilHydration({hydration:50},10,{rainfallMm:-100,evaporationPerHour:-5}).hydration,50);
 assert.equal(advanceSoilHydration({hydration:50},10,{rainfallMm:Infinity,evaporationPerHour:NaN}).hydration,50);
});

test("soil hydration shade factor is bounded before evaporation is applied",()=>{
 assert.equal(advanceSoilHydration({hydration:50},10,{evaporationPerHour:1,shadeFactor:99}).hydration,35);
 assert.equal(advanceSoilHydration({hydration:50},10,{evaporationPerHour:1,shadeFactor:-99}).hydration,50);
});


test("crop nutrient cycle consumes over elapsed time but replenishes only during active growth",()=>{
 const profile={nutrientDemand:{nitrogen:100},nutrientEffects:{phosphorus:0.5}};
 const result=advanceCropNutrientCycle({nitrogen:50,phosphorus:20,potassium:10},profile,24,1);
 assert.ok(result.consumed.nitrogen>0);
 assert.ok(result.soil.nitrogen<50);
 assert.ok(result.soil.phosphorus>20);
 assert.equal(result.satisfaction,1);
 const dormant=advanceCropNutrientCycle({nitrogen:50,phosphorus:20,potassium:10},profile,24,0);
 assert.ok(Math.abs(dormant.consumed.nitrogen-(100*24/288))<1e-9);
 assert.ok(Math.abs(dormant.soil.nitrogen-(50-100*24/288))<1e-9);
 assert.equal(dormant.soil.phosphorus,20);
 assert.equal(dormant.satisfaction,0);
});

test("all crop profiles declare finite non-negative NPK demand and finite NPK effects",()=>{
 const nutrients=["nitrogen","phosphorus","potassium"];
 assert.ok(Object.keys(CROP_PROFILES).length>0);
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  assert.ok(profile.nutrientDemand&&typeof profile.nutrientDemand==="object",cropId+" demand missing");
  assert.ok(profile.nutrientEffects&&typeof profile.nutrientEffects==="object",cropId+" effects missing");
  for(const [nutrient,value] of Object.entries(profile.nutrientDemand)){
   assert.ok(nutrients.includes(nutrient),cropId+" has unknown demand nutrient "+nutrient);
   assert.ok(Number.isFinite(value)&&value>=0,cropId+" has invalid "+nutrient+" demand");
  }
  for(const [nutrient,value] of Object.entries(profile.nutrientEffects)){
   assert.ok(nutrients.includes(nutrient),cropId+" has unknown effect nutrient "+nutrient);
   assert.ok(Number.isFinite(value),cropId+" has invalid "+nutrient+" effect");
  }
 }
});


test("fertilizer application safely ignores missing or malformed fertilizer input",()=>{
 const base={hydration:40,nitrogen:25,phosphorus:30,potassium:35};
 assert.deepEqual(applyFertilizer(base),createSoilState(base));
 assert.deepEqual(applyFertilizer(base,null),createSoilState(base));
 assert.deepEqual(applyFertilizer(base,42),createSoilState(base));
 assert.deepEqual(applyFertilizer(base,{nitrogen:-100,phosphorus:"invalid",potassium:Infinity}),createSoilState(base));
});

test("fertilizer application clamps each nutrient independently at the soil capacity",()=>{
 const next=applyFertilizer({nitrogen:95,phosphorus:20,potassium:99},{nitrogen:20,phosphorus:15,potassium:10});
 assert.deepEqual([next.nitrogen,next.phosphorus,next.potassium],[100,35,100]);
});


test("compost application safely handles absent or malformed option objects",()=>{
 const base={nitrogen:10,phosphorus:10,potassium:10};
 const expected=applySoilCompost(base);
 assert.deepEqual(applySoilCompost(base,null),expected);
 assert.deepEqual(applySoilCompost(base,42),expected);
 assert.deepEqual(applySoilCompost(base,{}),expected);
});

test("compost option overrides preserve explicit zero nutrient additions",()=>{
 const next=applySoilCompost({nitrogen:10,phosphorus:10,potassium:10},{nitrogen:0,phosphorus:5,potassium:0});
 assert.deepEqual([next.nitrogen,next.phosphorus,next.potassium],[10,15,10]);
});


test("crop nutrient cycle safely handles malformed profile and absorbed-state inputs",()=>{
 const soil={hydration:55,nitrogen:40,phosphorus:30,potassium:20};
 const baseline=advanceCropNutrientCycle(soil,{},24,0,{});
 for(const invalid of [null,42,"invalid"]){
  const result=advanceCropNutrientCycle(soil,invalid,24,0,invalid);
  assert.deepEqual(result,baseline);
 }
 const malformed=advanceCropNutrientCycle(soil,{nutrientDemand:null,nutrientEffects:42},24,0,{nitrogen:"bad",phosphorus:-10,potassium:Infinity});
 assert.deepEqual(malformed,baseline);
});

test("crop nutrient cycle does not mutate the caller soil or absorbed-state objects",()=>{
 const soil={hydration:60,nitrogen:50,phosphorus:40,potassium:30};
 const absorbed={nitrogen:5,phosphorus:2,potassium:1};
 const soilBefore={...soil},absorbedBefore={...absorbed};
 advanceCropNutrientCycle(soil,{nutrientDemand:{nitrogen:20},nutrientEffects:{potassium:0.2}},48,0.5,absorbed);
 assert.deepEqual(soil,soilBefore);
 assert.deepEqual(absorbed,absorbedBefore);
});


test("soil elapsed-time conversion uses 1000 game ticks per simulation hour",()=>{
  assert.equal(calculateElapsedSoilHours(1000,2200),1.2);
  assert.equal(calculateElapsedSoilHours(1000,1000),0);
  assert.equal(calculateElapsedSoilHours(null,2200),0);
});

test("soil elapsed-time conversion never moves backwards",()=>{
  assert.equal(calculateElapsedSoilHours(5000,4000),0);
});

test("crop nutrient updates preserve the soil weather clock",()=>{
 const source={hydration:64,nitrogen:70,phosphorus:55,potassium:45,lastUpdateGameTick:987654,soilType:"loam",fertilityClass:"mollisol",rainfallMultiplier:1.1};
 const result=advanceCropNutrientCycle(source,{nutrientDemand:{nitrogen:80,phosphorus:40,potassium:30}},12,0.2,{nitrogen:0,phosphorus:0,potassium:0});
 assert.equal(result.soil.lastUpdateGameTick,987654);
 assert.equal(source.lastUpdateGameTick,987654);
});

test("agriculture services safely normalize null, arrays, and primitive records",()=>{
 const baseline=createSoilState({});
 assert.deepEqual(createSoilState(null),baseline);
 assert.deepEqual(createSoilState([]),baseline);
 assert.equal(getSoilFertilityMultiplier(null),1);
 assert.equal(evaluateCropGrowth(null,null,null).suitable,true);
 assert.equal(evaluateCropGrowth({nutrientDemand:["nitrogen"]},{temperatureC:15},{}).nutrientFactor,1);
 assert.deepEqual(evaluateCropPlantingConditions(null,null),{suitable:true,failures:[],requiredSpace:1});
 assert.equal(canHarvestCrop(null,3),true);
 assert.deepEqual(applyCropNutrientEffects({},null),createSoilState({}));
});
test("soil and crop lifecycle options tolerate malformed option containers",()=>{
 const soil={hydration:50,nitrogen:50,phosphorus:50,potassium:50};
 assert.deepEqual(advanceSoilHydration(soil,1,null),advanceSoilHydration(soil,1,{}));
 assert.deepEqual(advanceSoilDay(soil,null),advanceSoilDay(soil,{}));
 assert.deepEqual(advanceCropLifecycle(0,24,null),advanceCropLifecycle(0,24,{}));
 assert.deepEqual(advanceCropLifecycle(1,24,{expiryLimit:NaN}),advanceCropLifecycle(1,24,{}));
});
test("numeric normalization safely falls back for values that cannot be converted",()=>{
 const hostile={valueOf(){throw new Error("invalid numeric conversion");}};
 assert.equal(createSoilState({hydration:hostile}).hydration,50);
 assert.equal(calculateElapsedSoilHours(hostile,1000),0);
 assert.equal(advanceCropLifecycle(0,hostile).expiry,0);
});

test("null and blank numeric values use field defaults instead of becoming zero",()=>{
 assert.equal(createSoilState({hydration:null,nitrogen:"",phosphorus:"   "}).hydration,50);
 assert.equal(createSoilState({hydration:null,nitrogen:"",phosphorus:"   "}).nitrogen,50);
 assert.equal(createSoilState({hydration:null,nitrogen:"",phosphorus:"   "}).phosphorus,50);
 assert.equal(advanceCropLifecycle(null,24).expiry,24/576);
});
test("elapsed soil clock rejects values that throw during numeric conversion",()=>{
 const hostile=Symbol("invalid-clock");
 assert.equal(calculateElapsedSoilHours(hostile,1000),0);
 assert.equal(calculateElapsedSoilHours(1000,hostile),0);
});
test("crop stage progression normalizes invalid maximum stage values",()=>{
 assert.deepEqual(advanceCropStage(2,NaN,250),{stage:0,remainder:50,mature:true});
 assert.deepEqual(advanceCropStage(2,-5,250),{stage:0,remainder:50,mature:true});
});

test("crop lifecycle expiry begins only after the crop becomes mature within a long update",()=>{
 const result=advanceCropLifecycle(0,24,{growing:true,healthy:true,mature:false,matureElapsedHours:12});
 assert.equal(result.expiryDelta,12/576);
 assert.equal(result.expiry,12/576);
});
test("crop lifecycle uses all elapsed time when growth is blocked or crop was already mature",()=>{
 assert.equal(advanceCropLifecycle(0,24,{growing:false,healthy:true,mature:false,matureElapsedHours:0}).expiryDelta,24/576);
 assert.equal(advanceCropLifecycle(0,24,{growing:false,healthy:true,mature:true}).expiryDelta,24/576);
});
test("crop lifecycle clamps mature elapsed time to the current update interval",()=>{
 assert.equal(advanceCropLifecycle(0,24,{growing:true,matureElapsedHours:100}).expiryDelta,24/576);
 assert.equal(advanceCropLifecycle(0,24,{growing:true,matureElapsedHours:-5}).expiryDelta,0);
});

test("all crop profiles define valid climate, seed, harvest, and planting requirements", () => {
 const nutrientKeys = new Set(["nitrogen", "phosphorus", "potassium"]);
 for (const [cropId, profile] of Object.entries(CROP_PROFILES)) {
  assert.ok(Number.isFinite(profile.minTemperatureC), cropId + " minimum temperature");
  assert.ok(Number.isFinite(profile.maxTemperatureC), cropId + " maximum temperature");
  assert.ok(profile.minTemperatureC <= profile.maxTemperatureC, cropId + " temperature range");
  assert.ok(Number.isFinite(profile.minHydration), cropId + " minimum hydration");
  assert.ok(Number.isFinite(profile.maxHydration), cropId + " maximum hydration");
  assert.ok(profile.minHydration >= 0 && profile.maxHydration <= 100 && profile.minHydration <= profile.maxHydration, cropId + " hydration range");
  assert.match(profile.seed, /^tfc:[a-z0-9_]+$/, cropId + " seed item identifier");
  assert.match(profile.harvest, /^tfc:[a-z0-9_]+$/, cropId + " harvest item identifier");
  assert.equal(typeof profile.twoBlock === "undefined" || typeof profile.twoBlock === "boolean", true, cropId + " twoBlock flag");
  assert.equal(typeof profile.requiresWater === "undefined" || typeof profile.requiresWater === "boolean", true, cropId + " water flag");
  assert.equal(typeof profile.supportRequired === "undefined" || typeof profile.supportRequired === "boolean", true, cropId + " support flag");
  assert.equal(typeof profile.spreading === "undefined" || typeof profile.spreading === "boolean", true, cropId + " spreading flag");
  if (profile.fruitBlock !== undefined) assert.match(profile.fruitBlock, /^tfc:[a-z0-9_]+$/, cropId + " fruit block identifier");
  for (const nutrient of Object.keys(profile.nutrientDemand ?? {})) assert.ok(nutrientKeys.has(nutrient), cropId + " demand nutrient " + nutrient);
  for (const nutrient of Object.keys(profile.nutrientEffects ?? {})) assert.ok(nutrientKeys.has(nutrient), cropId + " effect nutrient " + nutrient);
 }
});


test("all crop seed and harvest outputs are registered as real Behavior Pack items",()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const listFiles=folder=>readdirSync(join(root,folder),{withFileTypes:true}).flatMap(entry=>{
  const relative=join(folder,entry.name);
  if(entry.isDirectory())return listFiles(relative);
  return entry.isFile()&&entry.name.endsWith(".json")?[relative]:[];
 });
 const registered=new Set(listFiles("packs/behavior_pack/items").map(file=>{
  const data=JSON.parse(readFileSync(join(root,file),"utf8"));
  return data["minecraft:item"]?.description?.identifier;
 }).filter(Boolean));
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  assert.ok(registered.has(profile.seed),cropId+" seed item is not registered: "+profile.seed);
  assert.ok(registered.has(profile.harvest),cropId+" harvest item is not registered: "+profile.harvest);
 }
});

test("runtime crop profiles and canonical crops.json remain exactly synchronized",()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const canonical=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/crops.json"),"utf8"));
 assert.deepEqual(canonical,CROP_PROFILES);
});

test("crop lifecycle allocates only unused total growth potential to expiry",()=>{
 const growing=advanceCropLifecycle(0,24,{healthy:true,totalGrowthDelta:0.08,growthDelta:0.06});
 assert.ok(Math.abs(growing.expiryDelta-0.02)<1e-12);
 assert.ok(Math.abs(growing.expiry-0.02)<1e-12);
 const blocked=advanceCropLifecycle(0.1,24,{growing:false,healthy:true,totalGrowthDelta:0.04,growthDelta:0});
 assert.equal(blocked.expiryDelta,0.04);
 assert.equal(blocked.expiry,0.14);
 const mature=advanceCropLifecycle(0.2,24,{growing:false,healthy:true,mature:true,totalGrowthDelta:0.05,growthDelta:0});
 assert.equal(mature.expiry,0.25);
});
test("unhealthy crops still expire immediately and expiry never exceeds its configured limit",()=>{
 const dead=advanceCropLifecycle(0.4,1,{healthy:false,totalGrowthDelta:0.01,growthDelta:0});
 assert.equal(dead.expired,true);
 assert.equal(dead.expiry,2);
 const capped=advanceCropLifecycle(1.99,24,{healthy:true,totalGrowthDelta:0.5,growthDelta:0});
 assert.equal(capped.expiry,2);
 assert.equal(capped.expired,true);
});

test("three crop stages map to one TFC growth unit over 24 calendar days",()=>{
 assert.equal(CROP_GROWTH_POINTS_PER_HOUR,300/576);
 const fullDayCycle=calculateCropGrowthAllocation(0,0,CROP_GROWTH_POINTS_PER_HOUR*576);
 assert.equal(fullDayCycle.appliedGrowthPoints,300);
 assert.equal(fullDayCycle.growthDelta,1);
});
test("crop growth allocation accounts for persisted progress and maturity remainder",()=>{
 assert.deepEqual(calculateCropGrowthAllocation(0,90,60),{
  remainingGrowthPoints:210,appliedGrowthPoints:60,growthDelta:0.2
 });
 assert.deepEqual(calculateCropGrowthAllocation(2,50,100),{
  remainingGrowthPoints:50,appliedGrowthPoints:50,growthDelta:1/6
 });
 assert.deepEqual(calculateCropGrowthAllocation(3,0,100),{
  remainingGrowthPoints:0,appliedGrowthPoints:0,growthDelta:0
 });
});
test("crop growth allocation clamps invalid progress and negative growth safely",()=>{
 assert.deepEqual(calculateCropGrowthAllocation(-2,150,-10),{
  remainingGrowthPoints:200,appliedGrowthPoints:0,growthDelta:0
 });
 assert.deepEqual(calculateCropGrowthAllocation(3,100,100,3,100),{
  remainingGrowthPoints:0,appliedGrowthPoints:0,growthDelta:0
 });
});


test("climate-blocked crops still consume nutrients and persist uptake across later growth",()=>{
 const profile={nutrientDemand:{nitrogen:96,phosphorus:48,potassium:24}};
 const initial={hydration:70,nitrogen:80,phosphorus:40,potassium:30};
 const blocked=advanceCropNutrientCycle(initial,profile,24,0,{nitrogen:0,phosphorus:0,potassium:0});
 assert.deepEqual(blocked.consumed,{nitrogen:8,phosphorus:4,potassium:2});
 assert.deepEqual(blocked.absorbed,{nitrogen:8,phosphorus:4,potassium:2});
 assert.equal(blocked.soil.nitrogen,72);
 assert.equal(blocked.soil.phosphorus,36);
 assert.equal(blocked.soil.potassium,28);
 const first=advanceCropNutrientCycle(blocked.soil,profile,24,0.125,blocked.absorbed);
 assert.deepEqual(first.consumed,{nitrogen:8,phosphorus:4,potassium:2});
 assert.deepEqual(first.absorbed,{nitrogen:16,phosphorus:8,potassium:4});
 assert.equal(first.soil.nitrogen,64);
 assert.equal(first.soil.phosphorus,32);
 assert.equal(first.soil.potassium,26);
});

test("pickable harvest regrows from its retained first stage and normal harvest restarts from seedling stage",()=>{
 for(const [profile,afterHarvest,nextReadyAge] of [
  [{pickable:true},1,2],
  [{pickable:false},0,3]
 ]){
  assert.equal(canHarvestCrop(profile,afterHarvest),false);
  assert.equal(canHarvestCrop(profile,nextReadyAge),true);
 }
});


test("soil elapsed-time conversion uses 1000 game ticks per hour and ignores invalid clock movement",()=>{
 assert.equal(calculateElapsedSoilHours(0,24000),24);
 assert.equal(calculateElapsedSoilHours(12000,18000),6);
 assert.equal(calculateElapsedSoilHours(1000,1000),0);
 assert.equal(calculateElapsedSoilHours(2000,1000),0);
 assert.equal(calculateElapsedSoilHours(null,24000),0);
 assert.equal(calculateElapsedSoilHours("invalid",24000),0);
});

test("rainfall, evaporation, shade, and irrigation stay bounded over long offline intervals",()=>{
 const rainy=advanceSoilHydration({hydration:40},24,{rainfallMm:30,evaporationPerHour:0.15,shadeFactor:0.7});
 assert.equal(rainy.hydration,67.48);
 const dry=advanceSoilHydration({hydration:40},240,{evaporationPerHour:0.15,shadeFactor:1});
 assert.equal(dry.hydration,4);
 const saturated=advanceSoilHydration({hydration:95},24,{rainfallMm:100,evaporationPerHour:0});
 assert.equal(saturated.hydration,100);
 const parched=advanceSoilHydration({hydration:5},240,{evaporationPerHour:1});
 assert.equal(parched.hydration,0);
});


test("crop block exposes every runtime crop profile and all spreading fruit blocks are registered",()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const readBlock=relative=>JSON.parse(readFileSync(join(root,"packs/behavior_pack/blocks",relative),"utf8"))["minecraft:block"];
 const cropBlock=readBlock("crop.json");
 const cropTypes=cropBlock.description.states["tfc:crop_type"];
 assert.deepEqual([...cropTypes].sort(),Object.keys(CROP_PROFILES).sort());
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  if(profile.spreading!==true)continue;
  const fruitBlockPath=profile.fruitBlock.replace(/^tfc:/,"")+".json";
  const fruitBlock=readBlock(fruitBlockPath);
  assert.equal(fruitBlock.description.identifier,profile.fruitBlock,cropId+" fruit block registration");
 }
});


test("crop block exposes valid lifecycle, health, and vertical-part states",()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const cropBlock=JSON.parse(readFileSync(join(root,"packs/behavior_pack/blocks/crop.json"),"utf8"))["minecraft:block"];
 const states=cropBlock.description.states;
 assert.deepEqual(states["tfc:age"],[0,1,2,3]);
 assert.deepEqual(states["tfc:part"],["lower","upper"]);
 assert.deepEqual(states["tfc:condition"],["healthy","dead"]);
 assert.equal(cropBlock.components["tfc:crop_growth"] instanceof Object,true);
 assert.equal(cropBlock.components["minecraft:tick"].looping,true);
 const twoBlockCrops=Object.entries(CROP_PROFILES).filter(([,profile])=>profile.twoBlock===true);
 assert.ok(twoBlockCrops.length>=1);
 for(const [cropId,profile] of twoBlockCrops){
  assert.equal(typeof profile.seed,"string",cropId+" two-block crop seed");
  assert.equal(typeof profile.harvest,"string",cropId+" two-block crop harvest");
 }
});

test("red and yellow bell pepper crops yield green bell peppers while retaining distinct seeds",()=>{
 assert.equal(CROP_PROFILES.red_bell_pepper.harvest,"tfc:green_bell_pepper");
 assert.equal(CROP_PROFILES.yellow_bell_pepper.harvest,"tfc:green_bell_pepper");
 assert.equal(CROP_PROFILES.red_bell_pepper.seed,"tfc:red_bell_pepper_seed");
 assert.equal(CROP_PROFILES.yellow_bell_pepper.seed,"tfc:yellow_bell_pepper_seed");
 assert.equal(CROP_PROFILES.red_bell_pepper.pickable,true);
 assert.equal(CROP_PROFILES.yellow_bell_pepper.pickable,true);
});
test("all 29 crop profiles respect their lifetime NPK uptake budgets and keep soil values bounded",()=>{
 assert.equal(Object.keys(CROP_PROFILES).length,29);
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  const initial=createSoilState({hydration:75,nitrogen:100,phosphorus:100,potassium:100});
  const result=advanceCropNutrientCycle(initial,profile,576,1);
  for(const nutrient of ["nitrogen","phosphorus","potassium"]){
   const demand=profile.nutrientDemand?.[nutrient]??0;
   assert.ok(result.absorbed[nutrient]>=0&&result.absorbed[nutrient]<=demand,cropId+" "+nutrient+" absorption must not exceed lifetime demand");
   assert.ok(result.consumed[nutrient]>=0&&result.consumed[nutrient]<=demand,cropId+" "+nutrient+" consumption must stay within demand");
   assert.ok(result.soil[nutrient]>=0&&result.soil[nutrient]<=100,cropId+" "+nutrient+" soil stock must remain bounded");
   if(demand===0)assert.equal(result.absorbed[nutrient],0,cropId+" must not absorb an unrequested nutrient");
  }
 }
});

test("all 29 crop profiles consume elapsed-time NPK while growth is blocked, without replenishing soil",()=>{
 const initial=createSoilState({hydration:60,nitrogen:43,phosphorus:57,potassium:69});
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  const result=advanceCropNutrientCycle(initial,profile,24,0,{nitrogen:0,phosphorus:0,potassium:0});
  const expected={nitrogen:Math.min(initial.nitrogen,(profile.nutrientDemand?.nitrogen??0)/12),phosphorus:Math.min(initial.phosphorus,(profile.nutrientDemand?.phosphorus??0)/12),potassium:Math.min(initial.potassium,(profile.nutrientDemand?.potassium??0)/12)};
  assert.deepEqual(result.consumed,expected,cropId+" blocked elapsed-time consumption");
  assert.deepEqual(result.absorbed,expected,cropId+" blocked accumulated uptake");
  for(const nutrient of ["nitrogen","phosphorus","potassium"])assert.ok(Math.abs(result.soil[nutrient]-(initial[nutrient]-expected[nutrient]))<1e-9,cropId+" blocked growth must not replenish "+nutrient);
 }
});


test("breaking either half of a two-block crop resolves the same anchor and harvest stage",()=>{
 const lower=resolveTwoBlockCropBreak({part:"lower",cropType:"maize",age:3,otherCropType:"maize",otherPart:"upper",otherAge:3});
 assert.deepEqual(lower,{anchorYOffset:0,counterpartYOffset:1,expectedOtherPart:"upper",counterpartMatches:true,harvestAge:3});
 const upper=resolveTwoBlockCropBreak({part:"upper",cropType:"maize",age:3,otherCropType:"maize",otherPart:"lower",otherAge:2});
 assert.deepEqual(upper,{anchorYOffset:-1,counterpartYOffset:-1,expectedOtherPart:"lower",counterpartMatches:true,harvestAge:2});
});

test("two-block crop break never removes an unrelated or malformed neighboring block",()=>{
 for(const neighbor of [{otherCropType:"wheat",otherPart:"upper"},{otherCropType:"maize",otherPart:"lower"},{otherCropType:null,otherPart:null}]){
  const plan=resolveTwoBlockCropBreak({part:"lower",cropType:"maize",age:3,...neighbor});
  assert.equal(plan.counterpartMatches,false);
  assert.equal(plan.harvestAge,3);
 }
});


test("nutrient uptake is invariant when elapsed time is split across updates", () => {
  const profile = { nutrientDemand: { nitrogen: 96, phosphorus: 48, potassium: 24 } };
  const soil = createSoilState({ nitrogen: 80, phosphorus: 40, potassium: 30 });
  const whole = advanceCropNutrientCycle(soil, profile, 48, 0, { nitrogen: 0, phosphorus: 0, potassium: 0 });
  const first = advanceCropNutrientCycle(soil, profile, 24, 0, { nitrogen: 0, phosphorus: 0, potassium: 0 });
  const second = advanceCropNutrientCycle(first.soil, profile, 24, 0, first.absorbed);
  for (const nutrient of ["nitrogen", "phosphorus", "potassium"]) {
    assert.ok(Math.abs(whole.absorbed[nutrient] - second.absorbed[nutrient]) < 1e-9, nutrient + " uptake must not depend on tick batching");
    assert.ok(Math.abs(whole.soil[nutrient] - second.soil[nutrient]) < 1e-9, nutrient + " soil stock must not depend on tick batching");
  }
});

test("nutrient uptake stops at lifetime demand and cannot consume negative soil stock", () => {
  const profile = { nutrientDemand: { nitrogen: 12, phosphorus: 6, potassium: 3 } };
  const soil = createSoilState({ nitrogen: 2, phosphorus: 0, potassium: 1 });
  const result = advanceCropNutrientCycle(soil, profile, 1000, 1, {});
  assert.deepEqual(result.absorbed, { nitrogen: 2, phosphorus: 0, potassium: 1 });
  assert.deepEqual(result.soil && {
    nitrogen: result.soil.nitrogen,
    phosphorus: result.soil.phosphorus,
    potassium: result.soil.potassium
  }, { nitrogen: 0, phosphorus: 0, potassium: 0 });
  const exhausted = advanceCropNutrientCycle(result.soil, profile, 1000, 1, result.absorbed);
  assert.deepEqual(exhausted.consumed, { nitrogen: 0, phosphorus: 0, potassium: 0 });
  assert.deepEqual(exhausted.absorbed, result.absorbed);
});

test("positive crop nutrient effects replenish only during actual growth", () => {
  const profile = {
    nutrientDemand: { nitrogen: 24 },
    nutrientEffects: { nitrogen: 4, phosphorus: 2, potassium: 1 }
  };
  const soil = createSoilState({ nitrogen: 40, phosphorus: 40, potassium: 40 });
  const dormant = advanceCropNutrientCycle(soil, profile, 24, 0, {});
  assert.deepEqual(dormant.soil, createSoilState({
    nitrogen: 38, phosphorus: 40, potassium: 40
  }));
  const growing = advanceCropNutrientCycle(soil, profile, 24, 0.25, {});
  assert.ok(growing.soil.nitrogen > dormant.soil.nitrogen);
  assert.ok(growing.soil.phosphorus > dormant.soil.phosphorus);
  assert.ok(growing.soil.potassium > dormant.soil.potassium);
  for (const nutrient of ["nitrogen", "phosphorus", "potassium"]) {
    assert.ok(growing.soil[nutrient] >= 0 && growing.soil[nutrient] <= 100);
  }
});


test("all crop nutrient profiles keep negative effects aligned with lifetime NPK demand", () => {
  for (const [cropId, profile] of Object.entries(CROP_PROFILES)) {
    for (const nutrient of ["nitrogen", "phosphorus", "potassium"]) {
      const demand = profile.nutrientDemand[nutrient] ?? 0;
      const effect = profile.nutrientEffects[nutrient] ?? 0;
      if (effect < 0) {
        assert.ok(Math.abs(Math.abs(effect) - demand / 100) < 1e-9,
          cropId + " " + nutrient + " depletion effect must match its demand");
      } else if (effect > 0) {
        assert.equal(demand, 0,
          cropId + " " + nutrient + " soil-building effect must not also consume that nutrient");
      }
    }
  }
});

test("multiple crops sharing one soil conserve NPK and never overdraw shared stock", () => {
  const soil = createSoilState({ nitrogen: 1.5, phosphorus: 1, potassium: 0.75 });
  const crops = [
    { profile: CROP_PROFILES.wheat, absorbed: {} },
    { profile: CROP_PROFILES.potato, absorbed: {} },
    { profile: CROP_PROFILES.soybean, absorbed: {} }
  ];
  let shared = soil;
  const totalTaken = { nitrogen: 0, phosphorus: 0, potassium: 0 };
  for (const crop of crops) {
    const result = advanceCropNutrientCycle(shared, crop.profile, 288, 0, crop.absorbed);
    shared = result.soil;
    for (const nutrient of Object.keys(totalTaken)) totalTaken[nutrient] += result.consumed[nutrient];
  }
  for (const nutrient of Object.keys(totalTaken)) {
    assert.ok(shared[nutrient] >= 0 && shared[nutrient] <= 100, nutrient + " shared stock bounds");
    assert.ok(Math.abs((soil[nutrient] - shared[nutrient]) - totalTaken[nutrient]) < 1e-9,
      nutrient + " shared soil balance");
    assert.ok(totalTaken[nutrient] <= soil[nutrient] + 1e-9,
      nutrient + " total crop uptake cannot exceed shared stock");
  }
});


test("fertilizer application clamps every nutrient to 100 and ignores negative inputs", () => {
  const soil = createSoilState({ nitrogen: 95, phosphorus: 98, potassium: 40 });
  const next = applyFertilizer(soil, { nitrogen: 50, phosphorus: 20, potassium: -500 });
  assert.deepEqual(
    { nitrogen: next.nitrogen, phosphorus: next.phosphorus, potassium: next.potassium },
    { nitrogen: 100, phosphorus: 100, potassium: 40 }
  );
  assert.deepEqual(
    { nitrogen: soil.nitrogen, phosphorus: soil.phosphorus, potassium: soil.potassium },
    { nitrogen: 95, phosphorus: 98, potassium: 40 },
    "fertilizer application must not mutate the caller's soil state"
  );
});

test("soil day simulation changes hydration and leaching but does not regenerate nutrients passively", () => {
  const soil = createSoilState({ hydration: 50, nitrogen: 30, phosphorus: 20, potassium: 10 });
  const next = advanceSoilDay(soil, { rainfallMm: 5, evaporation: 1, nutrientLeaching: 0.2 });
  assert.equal(next.hydration, 54);
  assert.equal(next.nitrogen, 29.8);
  assert.equal(next.phosphorus, 19.8);
  assert.equal(next.potassium, 9.8);
  assert.equal(soil.nitrogen, 30, "daily simulation must not mutate source soil");
});

test("cover-crop nutrient replenishment is proportional to growth and respects soil caps", () => {
  const profile = { nutrientDemand: {}, nutrientEffects: { nitrogen: 0.9, phosphorus: 0.3, potassium: 0.2 } };
  const soil = createSoilState({ nitrogen: 99, phosphorus: 50, potassium: 50 });
  const dormant = advanceCropNutrientCycle(soil, profile, 24, 0, {});
  assert.equal(dormant.soil.nitrogen, 99);
  const growing = advanceCropNutrientCycle(soil, profile, 24, 0.5, {});
  assert.ok(growing.soil.nitrogen > 99 && growing.soil.nitrogen <= 100);
  assert.ok(growing.soil.phosphorus > 50);
  assert.ok(growing.soil.potassium > 50);
  assert.equal(soil.nitrogen, 99, "crop nutrient production must not mutate source soil");
});


test("fertilizer gains use the soil fertility multiplier and remain bounded",()=>{
 const soil=createSoilState({fertilityClass:"mollisol",nitrogen:95,phosphorus:50,potassium:99});
 const next=applyFertilizer(soil,{nitrogen:10,phosphorus:10,potassium:10});
 assert.equal(getSoilFertilityMultiplier(soil),1.2);
 assert.deepEqual(
  {nitrogen:next.nitrogen,phosphorus:next.phosphorus,potassium:next.potassium},
  {nitrogen:100,phosphorus:62,potassium:100}
 );
 assert.deepEqual(
  {nitrogen:soil.nitrogen,phosphorus:soil.phosphorus,potassium:soil.potassium},
  {nitrogen:95,phosphorus:50,potassium:99},
  "fertilizer must not mutate saved source soil"
 );
});

test("malformed fertilizer values cannot poison soil nutrient state",()=>{
 const soil=createSoilState({nitrogen:20,phosphorus:30,potassium:40});
 const next=applyFertilizer(soil,{nitrogen:NaN,phosphorus:Infinity,potassium:"not-a-number"});
 for(const nutrient of ["nitrogen","phosphorus","potassium"]){
  assert.ok(Number.isFinite(next[nutrient]),nutrient+" must stay finite");
  assert.ok(next[nutrient]>=0&&next[nutrient]<=100,nutrient+" must stay bounded");
 }
 assert.deepEqual(
  {nitrogen:next.nitrogen,phosphorus:next.phosphorus,potassium:next.potassium},
  {nitrogen:20,phosphorus:30,potassium:40}
 );
});


test("all 29 canonical crop profiles complete a bounded NPK lifecycle simulation",()=>{
 assert.equal(Object.keys(CROP_PROFILES).length,29);
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  const soil=createSoilState({nitrogen:100,phosphorus:100,potassium:100});
  const result=advanceCropNutrientCycle(soil,profile,288,1,{});
  for(const nutrient of ["nitrogen","phosphorus","potassium"]){
   const demand=profile.nutrientDemand[nutrient]??0;
   assert.ok(Number.isFinite(result.soil[nutrient]),cropId+" "+nutrient+" soil must remain finite");
   assert.ok(result.soil[nutrient]>=0&&result.soil[nutrient]<=100,cropId+" "+nutrient+" soil bounds");
   assert.ok(Number.isFinite(result.absorbed[nutrient]),cropId+" "+nutrient+" absorption must remain finite");
   assert.ok(result.absorbed[nutrient]>=0&&result.absorbed[nutrient]<=demand,cropId+" "+nutrient+" lifetime demand cap");
   assert.ok(result.consumed[nutrient]>=0&&result.consumed[nutrient]<=demand,cropId+" "+nutrient+" consumption bounds");
  }
  assert.ok(Number.isFinite(result.satisfaction)&&result.satisfaction>=0&&result.satisfaction<=1,cropId+" nutrient satisfaction");
  const quality=accumulateCropYieldQuality(0,0,result.satisfaction,1);
  assert.ok(Number.isFinite(quality.quality)&&quality.quality>=0&&quality.quality<=1,cropId+" yield quality");
  const yieldCount=calculateCropYield(8,quality.quality);
  assert.ok(Number.isFinite(yieldCount)&&yieldCount>=0,cropId+" harvest yield");
 }
});


test("all 29 crop profiles pass planting checks with their exact required space and supports",()=>{
 assert.equal(Object.keys(CROP_PROFILES).length,29);
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  const requiredSpace=profile.twoBlock===true?2:1;
  const result=evaluateCropPlantingConditions(profile,{
   availableSpace:requiredSpace,
   hasFreshWater:true,
   hasSupport:true
  });
  assert.equal(result.requiredSpace,requiredSpace,cropId+" required space");
  assert.equal(result.suitable,true,cropId+" should plant in a fully suitable environment");
  assert.deepEqual(result.failures,[],cropId+" should have no planting failures");
 }
});

test("crop planting checks reject missing water, support, and second-block clearance",()=>{
 const rice=evaluateCropPlantingConditions(CROP_PROFILES.rice,{availableSpace:1,hasFreshWater:false,hasSupport:true});
 assert.deepEqual(rice.failures,["fresh_water_required"]);
 const beans=evaluateCropPlantingConditions(CROP_PROFILES.green_beans,{availableSpace:2,hasFreshWater:true,hasSupport:false});
 assert.deepEqual(beans.failures,["support_required"]);
 const tall=evaluateCropPlantingConditions(CROP_PROFILES.maize,{availableSpace:1,hasFreshWater:true,hasSupport:true});
 assert.deepEqual(tall.failures,["insufficient_space"]);
});


test("29 crop profiles remain numerically stable through a full in-game year of daily nutrient updates",()=>{
 assert.equal(Object.keys(CROP_PROFILES).length,29);
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  let soil=createSoilState({fertilityClass:"mollisol",nitrogen:55,phosphorus:55,potassium:55});
  let absorbed={nitrogen:0,phosphorus:0,potassium:0};
  for(let day=0;day<365;day++){
   const cycle=advanceCropNutrientCycle(soil,profile,24,1,absorbed);
   soil=cycle.soil;
   absorbed=cycle.absorbed;
   for(const nutrient of ["nitrogen","phosphorus","potassium"]){
    assert.ok(Number.isFinite(soil[nutrient]),cropId+" day "+day+" "+nutrient+" soil");
    assert.ok(soil[nutrient]>=0&&soil[nutrient]<=100,cropId+" day "+day+" "+nutrient+" soil bounds");
    assert.ok(Number.isFinite(absorbed[nutrient]),cropId+" day "+day+" "+nutrient+" absorbed");
    assert.ok(absorbed[nutrient]>=0&&absorbed[nutrient]<=(profile.nutrientDemand[nutrient]??0),cropId+" day "+day+" "+nutrient+" demand cap");
   }
   assert.ok(Number.isFinite(cycle.satisfaction)&&cycle.satisfaction>=0&&cycle.satisfaction<=1,cropId+" day "+day+" satisfaction");
  }
 }
});
