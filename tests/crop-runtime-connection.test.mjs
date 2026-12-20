import test from "node:test";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
import { ACHIEVEMENTS } from "../packs/behavior_pack/scripts/core/achievement-service.mjs";
import { calculatePickableCropYield, calculateStandardCropYield } from "../packs/behavior_pack/scripts/core/agriculture-service.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

test("in-world wheat growth uses crop climate and soil suitability checks",()=>{
  assert.match(runtime,/evaluateCropGrowth\(profile,\{temperatureC:temperatureAt\(block\.dimension,block\.location\)\},soil\)/);
  assert.match(runtime,/advanceCropNutrientCycle\(soil,profile,seasonalElapsedHours,growthDelta,absorbed\)/);
  assert.match(runtime,/const growing=evaluation\.suitable&&seasonEvaluation\.canGrow&&hasWater&&hasSupport&&hasSpace&&age<3/);
  assert.match(runtime,/block\.getLightLevel\(\)/);
  assert.match(runtime,/cropCanGrow=growing&&canCropGrowAtLightLevel\(cropLightLevel\)/);
  assert.match(runtime,/if\(!lifecycle\.expired&&cropCanGrow&&age<3\)/);
  assert.match(runtime,/requirements\.push\("光量: 12以上"\)/);
  assert.match(runtime,/光量が不足しています（12以上必要）/);
  assert.match(runtime,/advanceCropGrowthProgress\(progress,evaluation\.growthMultiplier,CROP_GROWTH_POINTS_PER_HOUR\*activeGrowthHours\)/);
});

test("declared Bedrock Script API version supports crop light sampling",()=>{
 const manifest=JSON.parse(readFileSync(join(root,"packs/behavior_pack/manifest.json"),"utf8"));
 const dependency=manifest.dependencies.find(entry=>entry.module_name==="@minecraft/server");
 assert.ok(dependency,"@minecraft/server dependency exists");
 const [major,minor]=dependency.version.split(".").map(Number);
 assert.ok(major>2||(major===2&&minor>=3),"Block.getLightLevel requires @minecraft/server 2.3.0 or newer");
});

test("crop profiles use TFC Field Guide temperature and hydration ranges",()=>{
 assert.equal(CROP_PROFILES.wheat.minTemperatureC,-7);
 assert.equal(CROP_PROFILES.wheat.maxTemperatureC,22);
 assert.equal(CROP_PROFILES.wheat.minHydration,15);
 assert.equal(CROP_PROFILES.wheat.maxHydration,85);
 assert.equal(CROP_PROFILES.maize.minTemperatureC,-7);
 assert.equal(CROP_PROFILES.maize.maxTemperatureC,27);
 assert.equal(CROP_PROFILES.maize.minHydration,50);
 assert.equal(CROP_PROFILES.maize.maxHydration,100);
 assert.equal(CROP_PROFILES.potato.minTemperatureC,-7);
 assert.equal(CROP_PROFILES.potato.maxTemperatureC,22);
 assert.equal(CROP_PROFILES.potato.minHydration,35);
 assert.equal(CROP_PROFILES.potato.maxHydration,90);
});

test("crop harvest yield is based on accumulated nutrient quality",()=>{
 assert.match(runtime,/calculateStandardCropYield\(currentQuality\)/);
 assert.match(runtime,/accumulateCropYieldQuality\(/);
 assert.ok(runtime.includes('["crop_quality",1]'));
});

test("maize requires two blocks of space, grows an upper segment and harvests from either segment",()=>{
 assert.match(runtime,/seedProfile\.twoBlock\?\(top\.above\(\)\?\.isAir\?2:1\):1/);
 assert.match(runtime,/withState\("tfc:part","lower"\)/);
 assert.match(runtime,/if\(block\.permutation\.getState\("tfc:part"\)==="upper"\)return/);
 assert.match(runtime,/const upperBlock=profile\.twoBlock&&age<2\?block\.above\(\):null/);
 assert.match(runtime,/const hasSpace=!profile\.twoBlock\|\|age>=2\|\|upperBlock\?\.isAir===true/);
 assert.match(runtime,/createUpper:profile\.twoBlock&&age<2&&nextAge>=2/);
 assert.match(runtime,/withState\("tfc:part","upper"\)/);
 assert.match(runtime,/clicked\.permutation\.getState\("tfc:part"\)==="upper"\?clicked\.below\(\):clicked/);
});

test("rice, climbing crops and peppers enforce their special growth rules",()=>{
 assert.match(runtime,/function evaluateCropNearbyRequirements\(block,requiresWater,requiresSupport\)/);
 assert.match(runtime,/const nearby=evaluateCropNearbyRequirements\(soilBlock,profile\.requiresWater,profile\.supportRequired\)/);
 assert.match(runtime,/const hasWater=profile\.requiresWater&&cropType==="rice"\?isFreshWaterloggedCrop\(block\):nearby\.hasWater,hasSupport=nearby\.hasSupport/);
 assert.match(runtime,/if\(profile\.pickable\)/);
 assert.match(runtime,/block\.setPermutation\(block\.permutation\.withState\("tfc:age",nextAge\)\)/);
});

test("pumpkin and melon create harvestable fruit blocks beside mature plants",()=>{
 assert.match(runtime,/function trySpreadFruit\(block,profile\)/);
 assert.match(runtime,/const fruitBlock=profile\.fruitBlock/);
 assert.match(runtime,/existing>=2/);
 assert.match(runtime,/const selected=candidates\[Math\.floor\(Math\.random\(\)\*candidates\.length\)\]/);
 assert.match(runtime,/selected\.target\.setType\(fruitBlock\)/);
 assert.match(runtime,/profile\.spreading&&\(age>=3\|\|nextAge===3\)\)trySpreadFruit\(block,profile\)/);
 assert.match(runtime,/brokenId==="tfc:pumpkin_fruit"/);
 assert.match(runtime,/brokenId==="tfc:melon_fruit"/);
 const spreadStart=runtime.indexOf("function trySpreadFruit(block,profile)");
 const spreadEnd=runtime.indexOf("function removeTwoBlockCropUpperForHarvest",spreadStart);
 const spreadHelper=runtime.slice(spreadStart,spreadEnd);
 const chance=spreadHelper.indexOf("if(Math.random()>=0.2)return");
 const neighborScan=spreadHelper.indexOf("block.dimension.getBlock");
 assert.ok(chance>=0&&neighborScan>chance,"fruit spread probability is checked before neighbor scans");
 assert.match(spreadHelper,/existing>=2\|\|candidates\.length===0/);
});

test("pumpkin and melon fruit blocks have registered produce drops and matching crop profiles",()=>{
 for(const [cropId,fruitId,produceId] of [
  ["pumpkin","tfc:pumpkin_fruit","tfc:pumpkin"],
  ["melon","tfc:melon_fruit","tfc:melon"]
 ]){
  const profile=CROP_PROFILES[cropId];
  assert.equal(profile.spreading,true,cropId+" must use spreading fruit behavior");
  assert.equal(profile.fruitBlock,fruitId,cropId+" fruit block reference");
  assert.equal(profile.harvest,produceId,cropId+" produce item reference");
  const fruitPath=join(root,"packs/behavior_pack/blocks",fruitId.replace("tfc:","")+".json");
  const fruitBlock=JSON.parse(readFileSync(fruitPath,"utf8"))["minecraft:block"];
  assert.equal(fruitBlock.description.identifier,fruitId,cropId+" fruit block registration");
  const itemPath=join(root,"packs/behavior_pack/items",produceId.replace("tfc:","")+".json");
  const produce=JSON.parse(readFileSync(itemPath,"utf8"))["minecraft:item"];
  assert.equal(produce.description.identifier,produceId,cropId+" produce item registration");
  assert.ok(runtime.includes('if(brokenId==="'+fruitId+'")spawnBreakDrop(player,"'+produceId+'",1,event.block.location)'),cropId+" fruit block must drop its produce item");
 }
});

test("soil and crop runtime clocks never move backwards and failed soil reads do not consume elapsed crop time",()=>{
 assert.match(runtime,/const nowGameTick=soil\.lastUpdateGameTick===null\?requestedTick:Math\.max\(soil\.lastUpdateGameTick,requestedTick\)/);
 assert.match(runtime,/const nowGameTick=lastUpdate===null\?requestedGameTick:Math\.max\(lastUpdate,requestedGameTick\)/);
 assert.ok(runtime.indexOf("let soil,soilBlock;try{soilBlock=block.below();if(!soilBlock)return;soil=readSoil(soilBlock);}catch{return;}")<runtime.indexOf("writeWorldState(journalKey,update)"));
});

test("crop breaking returns seed at every living stage and quality-scales mature produce",()=>{
 const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const end=runtime.indexOf('\n  }\n  const seeds=',start);
 const section=runtime.slice(start,end);
 assert.ok(section.includes("if(canHarvestCrop(profile,harvestAge))"));
 assert.ok(section.includes('calculateStandardCropYield(Number.isFinite(quality)?quality:1)'));
 assert.ok(section.includes("spawnBreakDrop(player,harvestItem,amount,event.block.location)"));
 assert.ok(section.includes("spawnBreakDrop(player,profile.seed,1,event.block.location)"));
 assert.match(section,/if\(canHarvestCrop\(profile,harvestAge\)\)\{[\s\S]*?spawnBreakDrop\(player,harvestItem,amount,event\.block\.location\)[\s\S]*?spawnBreakDrop\(player,profile\.seed,1,event\.block\.location\)/);
});
test("dead crop breaking returns one seed when immature and one to three when mature",()=>{
 const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const end=runtime.indexOf('\n  }\n  const seeds=',start);
 const section=runtime.slice(start,end);
 assert.ok(section.includes("if(cropExpired)"));
 assert.ok(section.includes("const seedCount=harvestAge>=3?1+Math.floor(Math.random()*3):1"));
 assert.ok(section.includes("spawnBreakDrop(player,profile.seed,seedCount,event.block.location)"));
 assert.ok(section.indexOf("for(const kind of cropStateKinds)")<section.indexOf("if(cropExpired)"),"crop lifecycle metadata is cleared before drop resolution");
});
test("living spreading crops drop seed while fruit blocks provide the produce",()=>{
 const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const end=runtime.indexOf('\n  }\n  const seeds=',start);
 const section=runtime.slice(start,end);
 assert.ok(section.includes("}else if(profile.spreading){"));
 assert.ok(section.includes("spawnBreakDrop(player,profile.seed,1,event.block.location)"));
});

test("every crop seed and harvest output resolves to an exact registered item definition",()=>{
 const itemRoot=join(root,"packs/behavior_pack/items");
 for(const [cropType,profile] of Object.entries(CROP_PROFILES)){
  for(const field of ["seed","harvest"]){
   const id=profile[field];
   assert.equal(typeof id,"string",cropType+"."+field+" must be an item ID");
   const file=join(itemRoot,id.slice("tfc:".length).replaceAll("/","_")+".json");
   assert.ok(existsSync(file),cropType+"."+field+" item file must exist: "+id);
   const item=JSON.parse(readFileSync(file,"utf8"))["minecraft:item"];
   assert.equal(item?.description?.identifier,id,cropType+"."+field+" must declare exact ID");
  }
 }
});

test("runtime crop profiles and packaged crop data remain identical",()=>{
 const packaged=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/crops.json"),"utf8"));
 assert.deepEqual(packaged,CROP_PROFILES);
});

test("edible crop harvest items connect to the TFC nutrition and freshness component",()=>{
 for(const [cropType,profile] of Object.entries(CROP_PROFILES)){
  const file=join(root,"packs/behavior_pack/items",profile.harvest.slice("tfc:".length).replaceAll("/","_")+".json");
  const components=JSON.parse(readFileSync(file,"utf8"))["minecraft:item"]?.components??{};
  if(components["minecraft:food"])assert.ok(components["tfc:consume_food"],cropType+" edible harvest must use TFC nutrition");
 }
 assert.ok(runtime.includes('registerCustomComponent("tfc:consume_food"'));
});


test("every edible crop harvest has valid nutrition metadata and an active freshness decay profile",()=>{
 const decayStart=runtime.indexOf("const FOOD_DECAY_PROFILES=");
 const objectStart=runtime.indexOf("{",decayStart);
 const objectEnd=runtime.indexOf("};",objectStart);
 assert.ok(decayStart>=0&&objectStart>decayStart&&objectEnd>objectStart,"runtime food decay profiles must be declared");
 const decayProfiles=JSON.parse(runtime.slice(objectStart,objectEnd+1));
 const categories=new Set(["grain","fruit","vegetables","protein","dairy"]);
 for(const [cropType,profile] of Object.entries(CROP_PROFILES)){
  const file=join(root,"packs/behavior_pack/items",profile.harvest.slice("tfc:".length).replaceAll("/","_")+".json");
  const components=JSON.parse(readFileSync(file,"utf8"))["minecraft:item"]?.components??{};
  if(!components["minecraft:food"])continue;
  const food=components["tfc:consume_food"];
  assert.ok(food,cropType+" edible harvest must have TFC nutrition metadata");
  assert.equal(food.itemId,profile.harvest,cropType+" nutrition itemId must match harvest output");
  assert.ok(categories.has(food.category),cropType+" must use a supported nutrition category");
  assert.ok(Number.isFinite(food.nutrition)&&food.nutrition>0,cropType+" must have positive nutrition");
  assert.ok(Number.isFinite(food.hydration)&&food.hydration>=0,cropType+" must have valid hydration");
  assert.ok(Number.isFinite(decayProfiles[profile.harvest])&&decayProfiles[profile.harvest]>=0,cropType+" edible harvest must have an active freshness decay profile");
 }
});


test("every wild seed drop resolves to a registered item and every pickable crop seed has a wild recovery route",()=>{
 const marker="const WILD_SEED_DROPS=Object.freeze(";
 const start=runtime.indexOf(marker);
 const objectStart=runtime.indexOf("{",start);
 const objectEnd=runtime.indexOf("});",objectStart);
 assert.ok(start>=0&&objectStart>start&&objectEnd>objectStart,"wild seed drop table must exist");
 const wildDrops=JSON.parse(runtime.slice(objectStart,objectEnd+1));
 const recoverable=new Set(Object.values(wildDrops).flat());
 for(const [blockId,seeds] of Object.entries(wildDrops)){
  assert.ok(blockId.startsWith("minecraft:")||blockId.startsWith("tfc:"),blockId+" must use a supported block namespace");
  for(const seedId of seeds){
   assert.ok(seedId.startsWith("tfc:"),seedId+" must be a TFC seed item");
   const file=join(root,"packs/behavior_pack/items",seedId.slice("tfc:".length).replaceAll("/","_")+".json");
   assert.ok(existsSync(file),blockId+" seed drop item must exist: "+seedId);
   const item=JSON.parse(readFileSync(file,"utf8"))["minecraft:item"];
   assert.equal(item?.description?.identifier,seedId,seedId+" must declare its exact item ID");
  }
 }
 for(const [cropType,profile] of Object.entries(CROP_PROFILES)){
  if(profile.pickable===true)assert.ok(recoverable.has(profile.seed),cropType+" pickable crop seed must be recoverable from wild vegetation");
 }
});


test("crop harvest persists the crop reset before delivering outputs and restores state on delivery failure",()=>{
 const helper=runtime.indexOf("function prepareCropHarvestReset(block,nextAge)");
 const interaction=runtime.indexOf("async function cropInteractUnlocked(player,clicked)");
 const body=runtime.slice(interaction,runtime.indexOf("async function cropInteract(",interaction));
 assert.ok(helper>=0&&interaction>helper);
 assert.match(runtime.slice(helper,interaction),/const restore=\(\)=>/);
 assert.match(runtime.slice(helper,interaction),/for\(const \[kind,value\] of reset\)if\(!\(/);
 assert.match(body,/const rollback=prepareCropHarvestReset\(block,1\)/);
 assert.match(body,/const delivery= giveCropOutputs\(player,\[\[harvestItem,yieldCount\]\]\)/);
 assert.match(body,/if\(delivery!==true\)/);
 assert.match(body,/const rollback=prepareCropHarvestReset\(block,0\)/);
 assert.match(body,/const delivery=giveCropOutputs\(player,\[\[profile\.harvest,yieldCount\],\[profile\.seed,1\]\]\)/);
 assert.match(body,/if\(delivery!==true\)/);
});

test("crop harvest reports success only after output delivery is complete",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked(player,clicked){");
 const end=runtime.indexOf("async function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 const pickable=section.indexOf("const delivery= giveCropOutputs(player,[[harvestItem,yieldCount]])");
 const pickableSuccess=section.indexOf("実を収穫しました。株は残り、再び成長します。");
 const normal=section.indexOf("const delivery=giveCropOutputs(player,[[profile.harvest,yieldCount],[profile.seed,1]])");
 const normalSuccess=section.indexOf("収穫しました。収穫量補正:");
 assert.ok(pickable>=0&&pickableSuccess>pickable);
 assert.ok(normal>=0&&normalSuccess>normal);
 assert.doesNotMatch(section,/recordAchievement\(player,"first_crop"\)/);
});

test("charcoal forge achievement is granted only after fuel state is persisted",()=>{
 const stationStart=runtime.indexOf("async function station(player,id,block){");
 const stationEnd=runtime.indexOf("\nasync function knap(",stationStart);
 const section=runtime.slice(stationStart,stationEnd);
 const save=section.indexOf("const fuelStateSaved=writeWorldState(posKey(block,\"fire\"),addFuel(state,fuel))");
 const unlock=section.indexOf('if(id==="charcoal_forge")recordAchievement(player,"story.forge")');
 const failure=section.indexOf("if(!fuelStateSaved)");
 assert.ok(save>=0&&failure>save&&unlock>failure);
 assert.ok(section.indexOf("return;",failure)<unlock);
});

test("achievement notification catalog includes official TFC milestones",()=>{
 for(const id of ["story.knap_clay","story.copper_age","story.bronze_age"])assert.ok(ACHIEVEMENTS.some(entry=>entry.id===id));
});

import { validateCropProfiles } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

test("all canonical TFC crop profiles pass strict schema validation", () => {
 assert.deepEqual(validateCropProfiles(), []);
 assert.equal(Object.keys(CROP_PROFILES).length, 29);
});

test("crop profile validation rejects invalid climate, hydration, nutrient and item data", () => {
 const clone = () => Object.fromEntries(Object.entries(CROP_PROFILES).map(([id, profile]) => [
  id, { ...profile, nutrientDemand: { ...profile.nutrientDemand }, nutrientEffects: { ...profile.nutrientEffects } }
 ]));
 for (const [label, mutate, expected] of [
  ["reversed temperature", p => { p.wheat.minTemperatureC = 30; }, "wheat:invalid_temperature_range"],
  ["out of range hydration", p => { p.rice.maxHydration = 101; }, "rice:invalid_hydration_range"],
  ["negative nutrient demand", p => { p.potato.nutrientDemand.nitrogen = -1; }, "potato:invalid_nutrientDemand_nitrogen"],
  ["unknown nutrient", p => { p.wheat.nutrientEffects.calcium = 1; }, "wheat:invalid_nutrientEffects_calcium"],
  ["missing seed", p => { p.barley.seed = ""; }, "barley:invalid_seed"],
  ["missing spreading fruit", p => { p.pumpkin.fruitBlock = undefined; }, "pumpkin:invalid_fruitBlock"],
  ["unexpected fruit block", p => { p.wheat.fruitBlock = "tfc:wheat_fruit"; }, "wheat:unexpected_fruitBlock"]
 ]) {
  const profiles = clone();
  mutate(profiles);
  assert.ok(validateCropProfiles(profiles).includes(expected), label);
 }
 assert.deepEqual(validateCropProfiles(null), ["invalid_catalogue"]);
});

test("all 29 crop profiles expose the official Field Guide crop category",()=>{
 const expected={
  wheat:"cereal",maize:"cereal",potato:"vegetable",barley:"cereal",oat:"cereal",rye:"cereal",
  beet:"vegetable",cabbage:"vegetable",carrot:"vegetable",garlic:"vegetable",onion:"vegetable",squash:"vegetable",
  lentils:"legume",soybean:"legume",peanuts:"legume",rice:"cereal",cassava:"legume",green_beans:"legume",
  pumpkin:"spreading_vegetable",melon:"spreading_vegetable",tomato:"vegetable",
  red_bell_pepper:"pickable_vegetable",yellow_bell_pepper:"pickable_vegetable",
  alfalfa:"cover",canola:"cover",radish:"cover",sugarcane:"misc",jute:"misc",papyrus:"misc"
 };
 assert.deepEqual(Object.keys(CROP_PROFILES).sort(),Object.keys(expected).sort());
 for(const [id,category] of Object.entries(expected))assert.equal(CROP_PROFILES[id].category,category,id);
 assert.deepEqual(validateCropProfiles(),[]);
 assert.match(runtime,/分類:.*profile\.category/);
});
test("crop profile validator rejects unknown categories",()=>{
 const profiles=Object.fromEntries(Object.entries(CROP_PROFILES).map(([id,profile])=>[id,{...profile}]));
 profiles.wheat.category="unknown";
 assert.ok(validateCropProfiles(profiles).includes("wheat:invalid_category"));
});

test("generated crop data mirrors canonical profile categories and item references",()=>{
 const data=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/crops.json"),"utf8"));
 assert.deepEqual(Object.keys(data).sort(),Object.keys(CROP_PROFILES).sort());
 for(const [id,profile] of Object.entries(CROP_PROFILES)){
  assert.equal(data[id].category,profile.category,id+" category mirror");
  assert.equal(data[id].seed,profile.seed,id+" seed mirror");
  assert.equal(data[id].harvest,profile.harvest,id+" harvest mirror");
  for(const field of ["twoBlock","supportRequired","requiresWater","spreading","fruitBlock","pickable"]){
   assert.deepEqual(data[id][field],profile[field],id+" "+field+" mirror");
  }
 }
});

test("crop harvest aborts before mutation when any saved crop metadata cannot be snapshotted",()=>{
 const start=runtime.indexOf("function prepareCropHarvestReset(block,nextAge){");
 const end=runtime.indexOf("async function cropInteractUnlocked",start);
 const helper=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(helper,/const before=new Map\(\);/);
 assert.match(helper,/for\(const kind of keys\)/);
 assert.match(helper,/world\.getDynamicProperty\(key\)/);
 assert.match(helper,/catch\(error\)\{console\.warn\(/);
 assert.match(helper,/harvest aborted:[^\n]*return null;/);
 const snapshot=helper.indexOf("world.getDynamicProperty(key)");
 const firstWrite=helper.indexOf("writeWorldState(");
 assert.ok(snapshot>=0&&firstWrite>snapshot,"all prior metadata must be readable before the first reset write");
 assert.doesNotMatch(helper,/catch\{return \[kind,undefined\]\}/);
});

test("TFC crop seasonal rules are connected to planting, growth, and harvest runtime paths",()=>{
 assert.ok(runtime.includes('import { evaluateCropSeason, getCropSeasonFromMonthIndex, isWildCropMatureInMonthIndex } from "./core/crop-season-cycle-service.mjs"') || runtime.includes('import { evaluateCropSeason, getCropSeasonFromMonthIndex } from "./core/crop-season-cycle-service.mjs"'));
 assert.match(runtime,/const season=getCropSeasonFromMonthIndex\(getTfcCalendarDate\(world\.getDay\(\)\)\.monthIndex\);const seasonEvaluation=evaluateCropSeason\(seedProfile,season\);if\(!seasonEvaluation\.canPlant\)/);
 assert.match(runtime,/const growing=evaluation\.suitable&&seasonEvaluation\.canGrow&&hasWater&&hasSupport&&hasSpace&&age<3/);
 assert.match(runtime,/const canHarvest=canHarvestCrop\(profile,age\)&&seasonEvaluation\.canHarvest/);
 assert.match(runtime,/現在の季節は成長休止期間です/);
 assert.match(runtime,/現在の季節は収穫期間外です/);
});

test("seasonal dormancy pauses crop nutrient uptake and growth-derived expiry",()=>{
 const start=runtime.indexOf("function cropTick(block){");
 const end=runtime.indexOf("function fireTick(block)",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.ok(section.includes("const growing=evaluation.suitable&&seasonEvaluation.canGrow&&hasWater&&hasSupport&&hasSpace&&age<3"));
 assert.ok(section.includes("const nutrientCycle=advanceCropNutrientCycle(soil,profile,seasonalElapsedHours,growthDelta,absorbed)"));
 assert.ok(section.includes("const totalGrowthDelta=calculateCropTotalGrowthDelta(seasonalElapsedHours/576,nutrientCycle.totalConsumed,nutrientsForGrowth)"));
 assert.ok(section.includes("const activeGrowthHours=cropCanGrow?Math.min(elapsedHours,hoursToMaturity):0"));
 assert.ok(section.includes("advanceCropLifecycle(")&&section.includes(",elapsedHours,{growing"));
});

test("harvest rechecks the live TFC season after the asynchronous status form closes",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked(player,clicked){");
 const end=runtime.indexOf("async function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 const form=section.indexOf("await form.show(player)");
 const currentSeason=section.indexOf("const currentSeason=getCropSeasonFromMonthIndex(currentCalendar.monthIndex)",form);
 const guard=section.indexOf("!currentSeasonEvaluation.canHarvest",form);
 const reset=section.indexOf("prepareCropHarvestReset(block,",form);
 assert.ok(form>=0&&currentSeason>form&&guard>currentSeason&&reset>guard);
});

test("rice requires a single block of fresh water and remains waterlogged through crop growth",()=>{
 const cropBlock=JSON.parse(readFileSync(join(root,"packs/behavior_pack/blocks/crop.json"),"utf8"))["minecraft:block"];
 const liquidRules=cropBlock.components["minecraft:liquid_detection"]?.detection_rules??[];
 assert.ok(liquidRules.some(rule=>rule.liquid_type==="water"&&rule.can_contain_liquid===true),"crop blocks must support waterlogging");
 assert.match(runtime,/function isFreshWaterBlock\(block\)/);
 assert.match(runtime,/function isFreshWaterloggedCrop\(block\)/);
 assert.match(runtime,/block\.isWaterlogged!==true/);
 assert.match(runtime,/const hasWater=profile\.requiresWater&&cropType==="rice"\?isFreshWaterloggedCrop\(block\):nearby\.hasWater/);
 assert.match(runtime,/const hasRiceWater=isRice&&isFreshWaterBlock\(top\)&&top\.above\(\)\?\.isAir===true/);
 assert.match(runtime,/if\(isRice\)top\.setWaterlogged\(true\)/);
 assert.match(runtime,/top\.setType\(isRice\?plantingWaterBlockId:"minecraft:air"\)/);
});


test("pickable crop yield follows TFC's one-to-five plus random bonus formula",()=>{
 assert.equal(calculatePickableCropYield(0,0),1);
 assert.equal(calculatePickableCropYield(0,0.99),2);
 assert.equal(calculatePickableCropYield(0.5,0),3);
 assert.equal(calculatePickableCropYield(1,0),5);
 assert.equal(calculatePickableCropYield(1,0.99),6);
});

test("bell peppers yield green fruit before maturity and their colored fruit at full maturity",()=>{
 assert.match(runtime,/const harvestItem=currentAge>=3\?"tfc:"\+cropType:profile\.harvest/);
 assert.match(runtime,/const harvestItem=pickable&&harvestAge>=3\?"tfc:"\+cropType:profile\.harvest/);
 assert.match(runtime,/calculatePickableCropYield\(currentQuality\)/);
});


test("standard crop yield matches TFC's 6-to-10 loot range and nutrient multiplier",()=>{
 assert.equal(calculateStandardCropYield(0,0),1);
 assert.equal(calculateStandardCropYield(0,0.99),2);
 assert.equal(calculateStandardCropYield(0.5,0),3);
 assert.equal(calculateStandardCropYield(1,0),6);
 assert.equal(calculateStandardCropYield(1,0.99),10);
});

test("crop harvest interaction lock is dimension-and-position scoped and remains held across the async form",()=>{
 const start=runtime.indexOf("async function cropInteract(player,clicked){");
 const end=runtime.indexOf("function applyCropTickJournal",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(runtime,/function posKey\(block,kind\)\{const l=block\.location;return "tfc:"\+kind\+":"\+block\.dimension\.id\+":"\+Math\.floor\(l\.x\)\+","\+Math\.floor\(l\.y\)\+","\+Math\.floor\(l\.z\);\}/);
 assert.ok(section.indexOf("cropInteractionLocks.has(key)")<section.indexOf("cropInteractionLocks.set(key,token)"));
 assert.ok(section.indexOf("cropInteractionLocks.set(key,token)")<section.indexOf("await cropInteractUnlocked(player,clicked)"));
 assert.ok(section.indexOf("await cropInteractUnlocked(player,clicked)")<section.indexOf("cropInteractionLocks.delete(key)"));
 assert.match(section,/finally\{if\(cropInteractionLocks\.get\(key\)===token\)cropInteractionLocks\.delete\(key\);\}/);
});


test("crop harvest distinguishes safe no-delivery rollback from ambiguous partial delivery",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked(player,clicked){");
 const end=runtime.indexOf("async function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 const pickable=section.slice(section.indexOf("const delivery= giveCropOutputs"),section.indexOf("player.sendMessage(\"§a実を収穫しました。"));
 const standard=section.slice(section.indexOf("const delivery=giveCropOutputs"),section.indexOf("player.sendMessage(\"§a収穫しました。"));
 assert.match(pickable,/if\(delivery===false\)\{const restored=rollback\(\)/);
 assert.match(standard,/if\(delivery===false\)\{const upperRestored=restoreUpper\(\);const cropRestored=rollback\(\)/);
 assert.match(pickable,/else player\.sendMessage\(["][^\n]*重複防止のため株は収穫済み状態を維持します/);
 assert.match(standard,/else player\.sendMessage\(["][^\n]*重複防止のため株は収穫済み状態を維持します/);
 const ambiguousPickable=pickable.slice(pickable.indexOf("else player.sendMessage"));
 const ambiguousStandard=standard.slice(standard.indexOf("else player.sendMessage"));
 assert.doesNotMatch(ambiguousPickable,/rollback\(\)/);
 assert.doesNotMatch(ambiguousStandard,/restoreUpper\(\)|rollback\(\)/);
});

test("two-block crop rollback restores the upper half before restoring lower crop metadata and age",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked(player,clicked){");
 const end=runtime.indexOf("async function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 const failure=section.slice(section.indexOf("if(delivery!==true)",section.indexOf("const delivery=giveCropOutputs")),section.indexOf("return;",section.indexOf("if(delivery!==true)",section.indexOf("const delivery=giveCropOutputs"))));
 const upper=failure.indexOf("restoreUpper()");
 const lower=failure.indexOf("rollback()");
 assert.ok(upper>=0&&lower>upper,"upper block must be restored before lower crop state");
 assert.match(runtime,/const restore=\(\)=>\{[\s\S]*?world\.setDynamicProperty\(posKey\(block,kind\),raw\)/);
});


test("two-block crop break defers drops and metadata cleanup when counterpart cannot be removed",()=>{
 const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const end=runtime.indexOf('const seeds=WILD_SEED_DROPS[brokenId]',start);
 const section=runtime.slice(start,end);
 const read=section.indexOf("counterpartReadSucceeded=false");
 const readFailure=section.indexOf("counterpartReady=false",read);
 const counterpartRemoval=section.indexOf('other.setType("minecraft:air")');
 const removalFailure=section.indexOf("counterpartReady=false",counterpartRemoval);
 const cleanup=section.indexOf("if(counterpartReady)for(const kind of cropStateKinds)");
 const drops=section.indexOf("if(profile&&counterpartReady)");
 assert.ok(read>=0&&readFailure>read,"unreadable counterpart must mark the harvest as deferred");
 assert.ok(counterpartRemoval>readFailure&&removalFailure>counterpartRemoval,
  "failed counterpart removal must defer the harvest");
 assert.ok(cleanup>removalFailure&&drops>cleanup,
  "crop metadata cleanup and item drops must occur only after counterpart resolution");
 assert.match(section,/preserving crop metadata and drops/);
});
