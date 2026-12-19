import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
import { advanceCropNutrientCycle, applyCropNutrientEffects, applySoilCompost, createSoilState, getSoilFertilityMultiplier } from "../packs/behavior_pack/scripts/core/agriculture-service.mjs";
import { calculateCropSeasonalGrowthHours } from "../packs/behavior_pack/scripts/core/crop-season-cycle-service.mjs";

const root=join(fileURLToPath(new URL(".",import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const javaNutrients={
 cassava:[-0.5,0.4,0.2],green_beans:[-0.8,0.5,0.4],lentils:[-0.8,0.2,0.2],peanuts:[-0.9,0.5,0.5],soybean:[-0.8,0.6,0.3],
 barley:[0.75,-0.2,-0.2],oat:[1,-0.4,-0.3],rye:[1,-0.2,-0.4],maize:[0.9,-0.25,-0.25],wheat:[1,-0.3,-0.3],rice:[0.4,0.3,0.3],
 beet:[0.4,0.3,0.5],cabbage:[0.5,0.2,0.4],carrot:[0.5,0.3,0.4],garlic:[0.4,0.2,0.5],onion:[0.4,0.4,0.4],potato:[0.4,0.2,0.6],squash:[0.25,0.45,0.5],
 tomato:[0.4,0.5,0.6],red_bell_pepper:[0.3,0.4,0.5],yellow_bell_pepper:[0.3,0.4,0.5],pumpkin:[0.4,0.3,0.6],melon:[0.3,0.4,0.65],
 canola:[-0.3,-0.6,-1],radish:[-0.5,-1,-0.6],alfalfa:[-0.8,-0.5,-0.6],jute:[0.6,0.4,-0.4],papyrus:[0.6,-0.4,0.4],sugarcane:[0.5,0.5,0.5]
};

test("all 29 crop NPK soil effects preserve Java TFC nutrient direction",()=>{
 assert.equal(Object.keys(CROP_PROFILES).length,29);
 assert.equal(Object.keys(javaNutrients).length,29);
 for(const [crop,values] of Object.entries(javaNutrients)){
  const effects=CROP_PROFILES[crop].nutrientEffects;
  for(const [index,key] of ["nitrogen","phosphorus","potassium"].entries()){
   const javaValue=values[index],bedrockValue=effects[key]??0;
   assert.equal(Math.sign(bedrockValue),-Math.sign(javaValue),crop+" "+key);
  }
 }
});

test("Java crop climate ranges remain exact for representative cold, warm and flooded crops",()=>{
 const refs={
  wheat:{minTemperatureC:-7,maxTemperatureC:22,minHydration:15,maxHydration:85},
  maize:{minTemperatureC:-7,maxTemperatureC:27,minHydration:50},
  rice:{minTemperatureC:8,maxTemperatureC:31,minHydration:35},
  green_beans:{minTemperatureC:-2,maxTemperatureC:25,minHydration:25,maxHydration:90}
 };
 for(const [crop,expected] of Object.entries(refs))for(const [key,value] of Object.entries(expected))assert.equal(CROP_PROFILES[crop][key],value,crop+" "+key);
});

test("legume and cover crop rotation restores soil through the actual crop NPK cycle",()=>{
 let soil=createSoilState({nitrogen:40,phosphorus:40,potassium:40});
 soil=advanceCropNutrientCycle(soil,CROP_PROFILES.wheat,288,1).soil;
 const afterGrain={...soil};
 assert.ok(afterGrain.nitrogen<40,"grain crop must consume soil nitrogen");
 soil=advanceCropNutrientCycle(soil,CROP_PROFILES.soybean,288,1).soil;
 const afterLegume={...soil};
 assert.ok(afterLegume.nitrogen>afterGrain.nitrogen,"legume must replenish nitrogen through runtime nutrient effects");
 assert.ok(afterLegume.phosphorus<afterGrain.phosphorus,"legume still consumes phosphorus");
 assert.ok(afterLegume.potassium<afterGrain.potassium,"legume still consumes potassium");
 soil=advanceCropNutrientCycle(soil,CROP_PROFILES.alfalfa,288,1).soil;
 assert.ok(soil.nitrogen>afterLegume.nitrogen,"cover crop must replenish nitrogen");
 assert.ok(soil.phosphorus>afterLegume.phosphorus,"cover crop must replenish phosphorus");
 assert.ok(soil.potassium>afterLegume.potassium,"cover crop must replenish potassium");
});

test("compost closes the N/K recovery loop while leaving phosphorus unchanged",()=>{
 const soil=createSoilState({nitrogen:25,phosphorus:42,potassium:30,fertilityClass:"mollisol"});
 const next=applySoilCompost(soil);
 assert.equal(next.nitrogen,49);
 assert.equal(next.phosphorus,42);
 assert.equal(next.potassium,54);
 assert.equal(getSoilFertilityMultiplier(soil),1.2);
});

test("crop nutrient changes and fertilizer are clamped to the physical soil range",()=>{
 const depleted=applyCropNutrientEffects({nitrogen:0,phosphorus:100,potassium:0},{nitrogen:-2,phosphorus:2,potassium:-1},1);
 assert.deepEqual([depleted.nitrogen,depleted.phosphorus,depleted.potassium],[0,100,0]);
});


test("all 29 canonical crop profiles and nested nutrient tables are immutable",()=>{
 assert.equal(Object.keys(CROP_PROFILES).length,29);
 for(const [crop,profile] of Object.entries(CROP_PROFILES)){
  assert.ok(Object.isFrozen(profile),crop+" profile is frozen");
  assert.ok(Object.isFrozen(profile.nutrientDemand),crop+" nutrient demand is frozen");
  assert.ok(Object.isFrozen(profile.nutrientEffects),crop+" nutrient effects are frozen");
 }
});

test("all 29 crop profiles have valid climate, planting, and item references",()=>{
 const nutrients=new Set(["nitrogen","phosphorus","potassium"]);
 for(const [crop,profile] of Object.entries(CROP_PROFILES)){
  assert.ok(Number.isFinite(profile.minTemperatureC),crop+" min temperature");
  assert.ok(Number.isFinite(profile.maxTemperatureC),crop+" max temperature");
  assert.ok(profile.minTemperatureC<=profile.maxTemperatureC,crop+" temperature interval");
  assert.ok(Number.isFinite(profile.minHydration),crop+" min hydration");
  assert.ok(Number.isFinite(profile.maxHydration),crop+" max hydration");
  assert.ok(profile.minHydration>=0&&profile.maxHydration<=100&&profile.minHydration<=profile.maxHydration,crop+" hydration interval");
  assert.ok(typeof profile.seed==="string"&&profile.seed.startsWith("tfc:"),crop+" seed id");
  assert.ok(typeof profile.harvest==="string"&&profile.harvest.startsWith("tfc:"),crop+" harvest id");
  for(const [key,value] of Object.entries(profile.nutrientDemand)){
   assert.ok(nutrients.has(key),crop+" demand nutrient "+key);
   assert.ok(Number.isFinite(value)&&value>=0,crop+" demand value "+key);
  }
  for(const [key,value] of Object.entries(profile.nutrientEffects)){
   assert.ok(nutrients.has(key),crop+" effect nutrient "+key);
   assert.ok(Number.isFinite(value)&&value>=-1&&value<=1,crop+" effect value "+key);
  }
 }
});


test("all crop profiles resolve to registered crop states, seed items, harvest items, and fruit blocks",()=>{
 const cropBlock=JSON.parse(readFileSync(join(root,"packs/behavior_pack/blocks/crop.json"),"utf8"))["minecraft:block"];
 const cropTypes=cropBlock.description.states["tfc:crop_type"];
 assert.deepEqual([...cropTypes].sort(),Object.keys(CROP_PROFILES).sort(),"block crop states and canonical profiles must match exactly");
 for(const [cropId,profile] of Object.entries(CROP_PROFILES)){
  for(const field of ["seed","harvest"]){
   const itemId=profile[field];
   assert.equal(typeof itemId,"string",cropId+" "+field+" identifier");
   const itemPath=join(root,"packs/behavior_pack/items",itemId.replace(/^tfc:/,"").replaceAll("/","_")+".json");
   const item=JSON.parse(readFileSync(itemPath,"utf8"))["minecraft:item"];
   assert.equal(item.description.identifier,itemId,cropId+" "+field+" item identifier");
  }
  if(profile.fruitBlock){
   const blockPath=join(root,"packs/behavior_pack/blocks",profile.fruitBlock.replace(/^tfc:/,"")+".json");
   const fruit=JSON.parse(readFileSync(blockPath,"utf8"))["minecraft:block"];
   assert.equal(fruit.description.identifier,profile.fruitBlock,cropId+" fruit block identifier");
  }
 }
});



test("runtime uses fixed 4-block water and substrate hydration modifiers",()=>{
 assert.ok(runtime.includes("function hasFreshWaterWithinFourBlocks(block)"));
 assert.ok(runtime.includes("calculateEffectiveSoilHydration(soil,{nearbyFreshWater})"));
 assert.ok(!runtime.includes("next.hydration=Math.min(100,next.hydration+0.5*elapsedHours)"));
});

test("regional soil hydration stays separate from crop NPK cycling",()=>{
 const soilTickStart=runtime.indexOf("function soilTick(block){");
 const soilTickEnd=runtime.indexOf("\nfunction isFreshWaterBlock",soilTickStart);
 assert.ok(soilTickStart>=0&&soilTickEnd>soilTickStart,"soil tick must remain discoverable");
 const soilTick=runtime.slice(soilTickStart,soilTickEnd);
 assert.match(soilTick,/calculateTfcHydrationFromRainfall\(currentRainfall\)/);
 assert.doesNotMatch(soilTick,/advanceSoilHydration|rainfallMm|evaporationPerHour/);
 assert.doesNotMatch(soilTick,/advanceCropNutrientCycle|applyCropNutrientEffects|applyFertilizer/,"weather updates must not regenerate or consume NPK");
 const cropTickStart=runtime.indexOf("const nutrientCycle=advanceCropNutrientCycle");
 const cropTickEnd=runtime.indexOf("function fireTick",cropTickStart);
 assert.ok(cropTickStart>=0&&cropTickEnd>cropTickStart,"crop tick nutrient cycle must exist");
 const cropTick=runtime.slice(cropTickStart,cropTickEnd);
 assert.match(cropTick,/soil=nutrientCycle\.soil/);
 assert.doesNotMatch(cropTick,/soil\.hydration=Math\.max\(0,soil\.hydration-/,"regional rainfall hydration must not be depleted by crop growth");
 assert.match(cropTick,/soil,absorbed:nutrientCycle\.absorbed/,"crop soil and lifetime uptake must be journaled together");
 assert.match(runtime,/writeWorldState\(soilKey\(block\),next\)/,"soil weather updates must persist to the shared soil-block key");
});


test("offline crop growth counts only eligible months across seasonal boundaries",()=>{
 const profile={growingSeasons:["early_spring","mid_spring","late_spring"]};
 const month=8*24000;
 const hours=(startMonth,startDay,endMonth,endDay)=>
  calculateCropSeasonalGrowthHours(profile,startMonth*month+startDay*24000,endMonth*month+endDay*24000);
 assert.equal(hours(1,0,5,0),24*8*3,"spring growth only; dormant months are excluded");
 assert.equal(hours(4,0,7,0),24*8,"interval includes the final spring month before summer");
 assert.equal(hours(0,0,14,0),24*8*3,"year crossing counts the next spring once");
 assert.equal(calculateCropSeasonalGrowthHours({growingSeasons:[]},0,48000),48,"empty season list remains unrestricted");
 assert.equal(calculateCropSeasonalGrowthHours(profile,50000,50000),0,"duplicate timestamps add no growth");
});

test("runtime uses historical seasonal hours rather than applying the current season retroactively",()=>{
 assert.match(runtime,/calculateCropSeasonalGrowthHours\(profile,lastUpdate,nowGameTick\)/);
 assert.match(runtime,/CROP_GROWTH_POINTS_PER_HOUR\*seasonalGrowthHours\*evaluation\.growthMultiplier/);
 assert.doesNotMatch(runtime,/seasonEvaluation\.canGrow\?elapsedHours:0/);
});
