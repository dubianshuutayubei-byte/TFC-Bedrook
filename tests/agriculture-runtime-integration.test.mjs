import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const harvestPlanner = readFileSync(new URL("../packs/behavior_pack/scripts/core/crop-harvest-inventory-service.mjs", import.meta.url), "utf8");

const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
const profiles = readFileSync(new URL("../packs/behavior_pack/scripts/core/crop-profiles.mjs", import.meta.url), "utf8");

test("fertilizer items are consumed only after a fertilizer profile is matched", () => {
  assert.match(runtime, /const FERTILIZER_PROFILES=Object\.freeze\(/);
  assert.match(runtime, /"minecraft:bone_meal":\{name:"骨粉",nutrients:\{phosphorus:10\}\}/);
  assert.match(runtime, /"tfc:powder\/saltpeter":\{name:"硝石粉末",nutrients:\{nitrogen:10,potassium:40\}\}/);
  assert.match(runtime, /"tfc:compost":\{name:"堆肥",nutrients:\{nitrogen:20,potassium:20\}\}/);
  assert.match(runtime, /"tfc:wood_ash":\{name:"木灰",nutrients:\{phosphorus:10,potassium:20\}\}/);
  assert.match(runtime,/const nextSoil=applyFertilizer\(soil,fertilizer\.nutrients\);if\(!writeWorldState\(soilKey\(block\),nextSoil\)\)/);
});

test("weather history persists transitions and integrates known offline rainfall into soil hydration", () => {
  assert.ok(runtime.includes("loadTrackedFoodContainers();loadWeatherHistoryLedger();"));
  assert.ok(runtime.includes("system.runInterval(runContainerDropRecoveryWorker,20);"));
  assert.ok(runtime.includes("world.afterEvents.weatherChange.subscribe(event=>recordWeatherHistoryChange"));
  assert.match(runtime, /world\.setDynamicProperty\(WEATHER_HISTORY_KEY,serialized\)/);
  assert.match(runtime, /integrateTfcWeatherRainfall\(WEATHER_HISTORY_LEDGER,soilDimensionId,soil\.lastUpdateGameTick,nowGameTick/);
  assert.match(runtime, /advanceSoilHydration\(soil,elapsedHours,\{rainfallMm/);
  assert.doesNotMatch(runtime, /WEATHER_BY_DIMENSION/);
});

test("crop growth consumes hydration and applies each crop's NPK effects", () => {
  assert.match(runtime, /soil\.hydration=Math\.max\(0,soil\.hydration-2\*evaluation\.growthMultiplier\*activeGrowthHours\)/);
  assert.match(runtime, /advanceCropNutrientCycle\(soil,profile,seasonalElapsedHours,growthDelta,absorbed\)/);
  assert.match(profiles, /"lentils":\s*\{[\s\S]*?"nitrogen": 0\.8/);
  assert.match(profiles, /"soybean":\s*\{[\s\S]*?"nitrogen": 0\.8/);
});

test("pumpkin and melon fruit blocks produce their harvest items when broken", () => {
  assert.match(runtime, /if\(brokenId==="tfc:pumpkin_fruit"\)spawnBreakDrop\(player,"tfc:pumpkin",1,event\.block\.location\)/);
  assert.match(runtime, /if\(brokenId==="tfc:melon_fruit"\)spawnBreakDrop\(player,"tfc:melon",1,event\.block\.location\)/);
});

test("breaking the upper half of a mature two-block crop uses the lower half maturity for drops",()=>{
 const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const end=runtime.indexOf('\n  }\n  const seeds=',start);
 const section=runtime.slice(start,end);
 assert.match(section,/let harvestAge=age/);
 assert.match(section,/counterpart\.counterpartMatches/);
 assert.match(section,/if\(canHarvestCrop\(profile,harvestAge\)\)/);
 assert.doesNotMatch(section,/part!=="upper"&&!cropExpired/);
});
test("expired crops clear lifecycle state and return seeds without producing harvest",()=>{
 const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const end=runtime.indexOf('\n  }\n  const seeds=',start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/const cropExpired=readWorldState\(cropStateKey\("crop_expired"\),false\)===true/);
 assert.match(section,/if\(cropExpired\)\{[\s\S]*?spawnBreakDrop\(player,profile\.seed,seedCount,event\.block\.location\);\s*\}else if\(profile\.spreading\)/);
 assert.ok(section.indexOf("const cropExpired=")<section.indexOf("for(const kind of cropStateKinds)"));
 assert.match(section,/const seedCount=harvestAge>=3\?1\+Math\.floor\(Math\.random\(\)\*3\):1/);
 assert.match(section,/spawnBreakDrop\(player,profile\.seed,1,event\.block\.location\)/);
 const interaction=runtime.slice(runtime.indexOf("async function cropInteractUnlocked"),runtime.indexOf("\nfunction cropTick",runtime.indexOf("async function cropInteractUnlocked")));
 assert.match(interaction,/if\(readWorldState\(posKey\(block,"crop_expired"\),false\)===true\)\{player\.sendMessage\("§cこの作物は枯死しています。ブロックを破壊して片付けてください。"/);
});
test("breaking either half of a two-block crop resolves the same lower-anchor metadata",()=>{
 const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const end=runtime.indexOf('\n  }\n  const seeds=',start);
 const section=runtime.slice(start,end);
 assert.match(section,/const cropAnchorY=event\.block\.location\.y\+breakPlan\.anchorYOffset/);
 assert.match(section,/const cropExpired=readWorldState\(cropStateKey\("crop_expired"\),false\)===true/);
 assert.match(section,/const cropQuality=Number\(readWorldState\(cropStateKey\("crop_quality"\),1\)\)/);
});
test("two-block crop halves are removed together when either half is broken", () => {
  assert.match(runtime, /const permutation=event\.brokenBlockPermutation,cropType=permutation\?\.getState\("tfc:crop_type"\),profile=CROP_PROFILES\[cropType\],age=permutation\?\.getState\("tfc:age"\),part=permutation\?\.getState\("tfc:part"\)\?\?"lower"/);
  const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
  const end=runtime.indexOf("const seeds=",start);
  const section=runtime.slice(start,end);
  assert.match(section, /if\(profile\?\.twoBlock\)\{\s*const otherLocation=/);
  assert.ok(section.includes("harvestAge=counterpart.harvestAge"));
  assert.ok(section.includes('if(counterpart.counterpartMatches&&other)try{other.setType("minecraft:air");}'));
  assert.match(section,/resolveTwoBlockCropBreak\(\{part,cropType,age,otherCropType:/);
});

test("crop harvest UI rechecks maturity after the form closes", () => {
  assert.match(runtime, /const currentAge=Number\(block\.permutation\.getState\("tfc:age"\)\?\?0\)/);
  assert.match(runtime, /if\(!canHarvestCrop\(profile,currentAge\)\|\|!currentSeasonEvaluation\.canHarvest\)/);
});

test("soil runtime scales rain, evaporation and irrigation by elapsed in-game time",()=>{
  assert.match(runtime,/const requestedTick=world\.getDay\(\)\*24000\+world\.getTimeOfDay\(\)/);
  assert.match(runtime,/const nowGameTick=soil\.lastUpdateGameTick===null\?requestedTick:Math\.max\(soil\.lastUpdateGameTick,requestedTick\)/);
  assert.match(runtime,/calculateElapsedSoilHours\(soil\.lastUpdateGameTick,nowGameTick\)/);
  assert.match(runtime,/integrateTfcWeatherRainfall\(WEATHER_HISTORY_LEDGER,soilDimensionId,soil\.lastUpdateGameTick,nowGameTick/);
  assert.match(runtime,/advanceSoilHydration\(soil,elapsedHours,/);
  assert.match(runtime,/next\.hydration\+0\.5\*elapsedHours/);
  assert.match(runtime,/next\.lastUpdateGameTick=nowGameTick/);
});

test("soil runtime resets malformed persisted clocks without simulating from world creation",()=>{
 assert.match(runtime,/const rawSoilState=readWorldState\(soilKey\(block\),\{\}\)/);
 assert.match(runtime,/const validSoilClock=rawSoilClock==null\|\|\(typeof rawSoilClock==="number"&&Number\.isFinite\(rawSoilClock\)&&rawSoilClock>=0\)/);
 assert.match(runtime,/if\(!validSoilClock\)soil\.lastUpdateGameTick=null/);
 const start=runtime.indexOf("function soilTick(block)");
 assert.ok(runtime.indexOf("for(const offset of SOIL_WATER_SCAN_OFFSETS)",start)<runtime.indexOf("if(soil.lastUpdateGameTick===null)",start));
});

test("crop growth, soil water use and nutrient effects are scaled by elapsed in-game hours",()=>{
  assert.match(runtime,/const requestedGameTick=world\.getDay\(\)\*24000\+world\.getTimeOfDay\(\)/);
  assert.match(runtime,/const nowGameTick=lastUpdate===null\?requestedGameTick:Math\.max\(lastUpdate,requestedGameTick\)/);
  assert.match(runtime,/calculateElapsedSoilHours\(lastUpdate,nowGameTick\)/);
  assert.match(runtime,/advanceCropGrowthProgress\(progress,evaluation\.growthMultiplier,CROP_GROWTH_POINTS_PER_HOUR\*activeGrowthHours\)/);
  assert.match(runtime,/soil\.hydration-2\*evaluation\.growthMultiplier\*activeGrowthHours/);
  assert.match(runtime,/advanceCropNutrientCycle\(soil,profile,seasonalElapsedHours,growthDelta,absorbed\)/);
  assert.match(runtime,/calculateCropTotalGrowthDelta\(seasonalElapsedHours\/576,nutrientCycle\.totalConsumed,nutrientsForGrowth\)/);
  assert.match(runtime,/Seasonal dormancy is a true pause/);
  assert.match(runtime,/\["crop_last_update",world\.getDay\(\)\*24000\+world\.getTimeOfDay\(\)\]/);
  assert.match(runtime,/posKey\(block,"crop_last_update"\)/);
});

test("crop runtime repairs malformed persisted clocks instead of freezing crop updates",()=>{
 assert.match(runtime,/const rawLastUpdate=readWorldState\(cropClockKey,null\)/);
 assert.match(runtime,/typeof rawLastUpdate==="number"&&Number\.isFinite\(rawLastUpdate\)&&rawLastUpdate>=0\?rawLastUpdate:null/);
 assert.match(runtime,/if\(lastUpdate===null&&!writeWorldState\(cropClockKey,requestedGameTick\)\)/);
 const tickStart=runtime.indexOf("function cropTick(block)");
 assert.ok(runtime.indexOf("writeWorldState(cropClockKey,requestedGameTick)",tickStart)<runtime.indexOf("let soil,soilBlock;try{soilBlock=block.below()",tickStart));
});

test("spreading crop fruit requires a locally suitable soil and climate",()=>{
 const start=runtime.indexOf("function trySpreadFruit(block,profile)");
 const end=runtime.indexOf("function removeTwoBlockCropUpperForHarvest",start);
 const spread=runtime.slice(start,end);
 assert.match(spread,/const candidateSoil=readSoil\(below\)/);
 assert.match(spread,/const candidateClimate=\{temperatureC:temperatureAt\(block\.dimension,location\)\}/);
 assert.match(spread,/evaluateCropGrowth\(profile,candidateClimate,candidateSoil\)\.suitable/);
 assert.ok(spread.indexOf("target?.isAir!==true")<spread.indexOf("evaluateCropGrowth"));
 assert.match(spread,/existing>=2\|\|candidates\.length===0/);
});
test("crop runtime applies multiple accumulated growth stages in one update and caps at maturity",()=>{
 assert.match(runtime,/nextAge=Math\.min\(3,age\+growth\.stagesAdvanced\)/);
 assert.match(runtime,/createUpper:profile\.twoBlock&&age<2&&nextAge>=2/);
 assert.match(runtime,/if\(!lifecycle\.expired&&profile\.spreading&&\(age>=3\|\|nextAge===3\)\)trySpreadFruit/);
});

test("crop harvest revalidates the same crop and live readiness after the async UI",()=>{
 assert.ok(runtime.includes('block.typeId!=="tfc:crop"'));
 assert.ok(runtime.includes("if(!canHarvestCrop(profile,currentAge)||!currentSeasonEvaluation.canHarvest)"));
 assert.ok(runtime.includes("const canHarvest=canHarvestCrop(profile,age)"));
});

test("crop yield quality accumulates over growth instead of taking the single worst tick",()=>{
 assert.ok(runtime.includes("accumulateCropYieldQuality("));
 assert.ok(runtime.includes('posKey(block,"crop_yield_weight")'));
 assert.ok(runtime.includes("growthDelta,activeGrowthTotalDelta"));
 assert.ok(runtime.includes("quality,weight,progress,lastUpdate:nowGameTick"));
});


test("crop tick loads persisted progress before estimating time to maturity",()=>{
 const start=runtime.indexOf("function cropTick(block)");
 const end=runtime.indexOf("function fireTick(block)",start);
 const section=runtime.slice(start,end);
 const progressRead=section.indexOf('let progress=readCropNumber(block,"crop_progress",0,0,99.999999)');
 const remainingRead=section.indexOf("const growthAllocation=calculateCropGrowthAllocation(age,progress,growthPoints,3,100)");
 assert.ok(progressRead>=0,"crop progress must be loaded");
 assert.ok(remainingRead>progressRead,"time-to-maturity must only use initialized progress");
 assert.equal((section.match(/let progress=readCropNumber\(block,"crop_progress"/g)||[]).length,1);
});

test("crop runtime advances expiry for immature and mature plants and blocks expired crops",()=>{
 assert.ok(runtime.includes("advanceCropLifecycle("));
 assert.ok(runtime.includes("mature:age>=3"));
 assert.ok(runtime.includes("expired:lifecycle.expired"));
 assert.ok(runtime.includes('readWorldState(posKey(block,"crop_expired"),false)===true'));
 assert.ok(runtime.includes('["crop_expiry",0]'));
});


test("crop runtime uses accumulated NPK uptake for yield and persists absorption",()=>{
 assert.ok(runtime.includes("advanceCropNutrientCycle("));
 assert.ok(runtime.includes('posKey(block,"crop_absorbed_nutrients")'));
 assert.ok(runtime.includes("calculateCropNutrientSatisfaction(growthNutrientCycle.totalAvailable,growthNutrientCycle.totalRequired,growthDelta,activeGrowthTotalDelta)"));
 assert.ok(runtime.includes('["crop_absorbed_nutrients",{nitrogen:0,phosphorus:0,potassium:0}]'));
 assert.ok(runtime.includes('posKey(block,"crop_absorbed_nutrients")'));
 assert.ok(!runtime.includes("applyCropNutrientEffects(soil,profile.nutrientEffects"));
});


test("crop growth maps Bedrock stages using only active growth hours",()=>{
 assert.ok(runtime.includes("CROP_GROWTH_POINTS_PER_HOUR*activeGrowthHours*evaluation.growthMultiplier"));
 assert.ok(runtime.includes("calculateCropGrowthAllocation(age,progress,growthPoints,3,100)"));
 assert.ok(runtime.includes("calculateCropTotalGrowthDelta(seasonalElapsedHours/576,nutrientCycle.totalConsumed,nutrientsForGrowth)"));
 assert.ok(runtime.includes("totalGrowthDelta,growthDelta"));
 assert.ok(!runtime.includes("expiryGrowthPotential"));
});


test("crop yield quality excludes post-maturity elapsed time while expiry retains it",()=>{
 assert.match(runtime,/const totalGrowthDelta=calculateCropTotalGrowthDelta\(seasonalElapsedHours\/576,nutrientCycle\.totalConsumed,nutrientsForGrowth\)/);
 assert.match(runtime,/const growthNutrientCycle=advanceCropNutrientCycle\(soil,profile,activeGrowthHours,growthDelta,absorbed\)/);
 assert.match(runtime,/const activeGrowthTotalDelta=calculateCropTotalGrowthDelta\(activeGrowthHours\/576,growthNutrientCycle\.totalConsumed,nutrientsForGrowth\)/);
 assert.match(runtime,/calculateCropNutrientSatisfaction\(growthNutrientCycle\.totalAvailable,growthNutrientCycle\.totalRequired,growthDelta,activeGrowthTotalDelta\)/);
 assert.match(runtime,/totalGrowthDelta,growthDelta/);
});

test("crop yield runtime includes TFC nutrient uptake bonus in total growth delta",()=>{
 assert.match(runtime,/calculateCropTotalGrowthDelta\(seasonalElapsedHours\/576,nutrientCycle\.totalConsumed,nutrientsForGrowth\)/);
 assert.match(runtime,/calculateCropNutrientSatisfaction\(growthNutrientCycle\.totalAvailable,growthNutrientCycle\.totalRequired,growthDelta,activeGrowthTotalDelta\)/);
});


test("crop growth commits through a recoverable write-ahead journal and advances its clock last",()=>{
 const start=runtime.indexOf("function applyCropTickJournal(block,journal){");
 const end=runtime.indexOf("\nfunction fireTick(block)",start);
 const commit=runtime.slice(start,end);
 assert.ok(start>=0&&end>start,"crop journal helpers must be present");
 assert.match(runtime,/const pendingResult=readCropTickJournal\(journalKey\);[\s\S]*?applyCropTickJournal\(block,pendingResult\.journal\)/);
 assert.ok(runtime.indexOf("writeWorldState(journalKey,update)")<runtime.indexOf("applyCropTickJournal(block,update)"));
 assert.ok(commit.indexOf('[posKey(block,"crop_last_update"),journal.lastUpdate]')>=0);
 assert.ok(commit.indexOf('[posKey(block,"crop_last_update"),journal.lastUpdate]')<commit.indexOf("writeWorldState(key,null)"));
 assert.match(commit,/if\(!writeWorldStateIfChanged\(stateKey,value\)\)return false/);
 assert.match(commit,/journal\.createUpper/);
});


test("fertilizer is refunded when soil persistence fails",()=>{
 assert.match(runtime,/if\(!writeWorldState\(soilKey\(block\),nextSoil\)\)\{const refunded=give\(player,held\.typeId,1\)/);
 assert.match(runtime,/土壌保存に失敗したため肥料を返却しました/);
 assert.match(runtime,/土壌保存と肥料返却に失敗しました/);
});

test("crop journal recovery can finish an upper-half write after a partial block update",()=>{
 const start=runtime.indexOf("function applyCropTickJournal(block,journal){");
 const end=runtime.indexOf("\nfunction cropTick(block)",start);
 const section=runtime.slice(start,end);
 assert.match(section,/if\(upperBlock\.isAir\)upperBlock\.setType\("tfc:crop"\)/);
 assert.match(section,/if\(upperBlock\.typeId!=="tfc:crop"\|\|upperBlock\.permutation\.getState\("tfc:part"\)!=="upper"[\s\S]*?upperBlock\.setPermutation/);
});


test("crop journal replay validates persisted values before writing world state",()=>{
 const start=runtime.indexOf("function applyCropTickJournal(block,journal){");
 const end=runtime.indexOf("\nfunction cropTick(block)",start);
 const section=runtime.slice(start,end);
 assert.match(section,/journal\.version!==1/);
 assert.match(section,/journal\.soil\[key\]>=0&&journal\.soil\[key\]<=100/);
 assert.match(section,/journal\.absorbed\[key\]>=0/);
 assert.match(section,/!CROP_PROFILES\[journal\.cropType\]/);
 assert.match(section,/journal\.age>3/);
});


test("crop planting checks every persisted initialization field and rolls back the seed only after block cleanup",()=>{
 const start=runtime.indexOf("async function farmlandInteract(player,block){");
 const end=runtime.indexOf("\nfunction currentTemperatureC",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start,"farmland interaction section must exist");
 assert.match(section,/const initialCropState=\[/);
 assert.match(section,/for\(const \[key,value\] of initialCropState\)if\(!writeWorldState\(posKey\(top,key\),value\)\)throw new Error/);
 assert.ok(section.indexOf('top.setType("tfc:crop")')<section.indexOf("initialCropState"));
 assert.match(section,/if\(blockRolledBack\)\{[\s\S]*?give\(player,seedProfile\.seed,1\)/);
 assert.match(section,/else\{[\s\S]*?種の二重返却を防ぎました/);
 assert.doesNotMatch(section,/writeWorldState\(soilKey\(block\),soil\)/);
});


test("crop interactions serialize concurrent harvest forms by crop position",()=>{
 assert.match(runtime,/const cropInteractionLocks=new Map\(\)/);
 assert.match(runtime,/async function cropInteract\(player,clicked\)/);
 assert.match(runtime,/cropInteractionLocks\.has\(key\)/);
 assert.match(runtime,/cropInteractionLocks\.set\(key,token\)/);
 assert.match(runtime,/finally\{if\(cropInteractionLocks\.get\(key\)===token\)cropInteractionLocks\.delete\(key\);\}/);
 assert.match(runtime,/async function cropInteractUnlocked\(player,clicked\)/);
});

test("crop harvest revalidates expiry and uses current quality after the async form",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked(player,clicked){");
 const end=runtime.indexOf("\nasync function cropInteract(player,clicked){",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.ok(section.indexOf("await form.show(player)")<section.indexOf('readWorldState(posKey(block,"crop_expired"),false)===true',section.indexOf("await form.show(player)")));
 assert.match(section,/const currentQuality=Math\.max\(0,Math\.min\(1,Number\(readWorldState\(posKey\(block,"crop_quality"\),1\)\)\|\|0\)\)/);
 assert.match(section,/calculateStandardCropYield\(currentQuality\)/);
});


test("farmland conversion checks soil persistence and rolls the block back on failure",()=>{
 const start=runtime.indexOf('const originalBlockType=block.typeId;');
 const end=runtime.indexOf('catch(error){console.warn("[TFC-Bedrook] farmland conversion failed:",error);}',start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.ok(section.indexOf('block.setType("tfc:farmland")')<section.indexOf('if(!writeWorldState(soilKey(block),soil))'));
 assert.match(section,/if\(!writeWorldState\(soilKey\(block\),soil\)\)\{try\{block\.setType\(originalBlockType\);\}/);
 assert.match(section,/耕作土への変換を取り消しました/);
});


test("crop harvest output delivery uses a pure all-or-nothing planner before inventory mutation",()=>{
 const helperStart=runtime.indexOf("function giveCropOutputs(player,outputs){");
 const helperEnd=runtime.indexOf("\nfunction fillWaterVessel",helperStart);
 const helper=runtime.slice(helperStart,helperEnd);
 assert.ok(helperStart>=0&&helperEnd>helperStart,"atomic crop output helper must exist");
 assert.match(helper,/planCropOutputDelivery\(snapshots,outputs,maxStackSizes\)/);
 assert.match(helper,/const applied=\[\]/);
 assert.match(helper,/for\(const operation of applied\.reverse\(\)\)/);
 assert.match(helper,/operation\.originalAmount/);
 assert.match(helper,/let rollbackComplete=true/);
 assert.match(helper,/return rollbackComplete\?false:null/);
 assert.match(helper,/crop harvest inventory snapshot failed/);
 assert.match(runtime,/import \{ planCropOutputDelivery \} from "\.\/core\/crop-harvest-inventory-service\.mjs"/);
 assert.match(harvestPlanner,/if\s*\(remaining\s*>\s*0\)\s*return\s*\{\s*ok:\s*false,\s*reason:\s*"insufficient_space"/);
 assert.match(harvestPlanner,/hasLore === true/);
 assert.match(harvestPlanner,/originalAmount/);
 const harvestStart=runtime.indexOf("async function cropInteractUnlocked(player,clicked){");
 const harvestEnd=runtime.indexOf("async function cropInteract(player,clicked){",harvestStart);
 const harvest=runtime.slice(harvestStart,harvestEnd);
 assert.ok(harvestStart>=0&&harvestEnd>harvestStart);
 assert.match(harvest,/const rollback=prepareCropHarvestReset\(block,1\)/);
 assert.match(harvest,/const delivery= giveCropOutputs\(player,\[\[harvestItem,yieldCount\]\]\)/);
 assert.match(harvest,/delivery===false\).*rollback\(\)/s);
 assert.match(harvest,/const rollback=prepareCropHarvestReset\(block,0\)/);
 assert.match(harvest,/const delivery=giveCropOutputs\(player,\[\[profile\.harvest,yieldCount\],\[profile\.seed,1\]\]\)/);
 assert.match(harvest,/delivery===false\).*restoreUpper\(\).*rollback\(\)/s);
 assert.match(harvest,/重複防止のため株は収穫済み状態を維持します/);
 const pickableBranch=harvest.slice(harvest.indexOf("if(profile.pickable){"));
 const normalBranch=harvest.slice(harvest.indexOf("if(profile.spreading)return;"));
 assert.ok(pickableBranch.indexOf("prepareCropHarvestReset(block,1)")<pickableBranch.indexOf("giveCropOutputs"));
 assert.ok(normalBranch.indexOf("prepareCropHarvestReset(block,0)")<normalBranch.indexOf("giveCropOutputs"));
});

test("breaking a pickable crop returns its seed as well as any stage-appropriate produce",()=>{
 const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const end=runtime.indexOf('\n  }\n  const seeds=',start);
 const section=runtime.slice(start,end);
 assert.ok(section.includes("const pickable=profile.pickable===true;"));
 assert.ok(section.includes("spawnBreakDrop(player,profile.seed,1,event.block.location)"));
 assert.ok(!section.includes("if(!pickable)spawnBreakDrop"));
});


test("every runtime fertilizer has a matching registered item and valid NPK values",()=>{
 const marker="const FERTILIZER_PROFILES=Object.freeze(";
 const start=runtime.indexOf(marker);
 const objectStart=runtime.indexOf("{",start);
 const objectEnd=runtime.indexOf("});",objectStart);
 assert.ok(start>=0&&objectStart>start&&objectEnd>objectStart,"fertilizer profiles must be declared");
 const fertilizers={};
 const profilePattern=/"(minecraft|tfc):([^"]+)":\{name:"([^"]+)",nutrients:\{([^}]+)\}\}/g;
 for(const match of runtime.slice(objectStart,objectEnd+1).matchAll(profilePattern)){
  const itemId=match[1]+":"+match[2],nutrients={};
  for(const nutrientMatch of match[4].matchAll(/([a-z]+):(-?\d+(?:\.\d+)?)/g))nutrients[nutrientMatch[1]]=Number(nutrientMatch[2]);
  fertilizers[itemId]={name:match[3],nutrients};
 }
 assert.ok(Object.keys(fertilizers).length>0,"fertilizer table must contain profiles");
 for(const [itemId,profile] of Object.entries(fertilizers)){
  if(itemId.startsWith("tfc:")){
   const file=itemId.slice("tfc:".length).replaceAll("/","_")+".json";
   const item=JSON.parse(readFileSync(new URL("../packs/behavior_pack/items/"+file,import.meta.url),"utf8"))["minecraft:item"];
   assert.equal(item.description.identifier,itemId,itemId+" must resolve to its exact item definition");
  }else{
   assert.ok(itemId.startsWith("minecraft:"),itemId+" must use a supported item namespace");
  }
  assert.ok(profile.name.length>0,itemId+" must have a display name");
  assert.ok(Object.keys(profile.nutrients).length>0,itemId+" must supply at least one nutrient");
  for(const [nutrient,value] of Object.entries(profile.nutrients)){
   assert.ok(["nitrogen","phosphorus","potassium"].includes(nutrient),itemId+" has an unsupported nutrient");
   assert.ok(Number.isFinite(value)&&value>0,itemId+" nutrient values must be positive and finite");
  }
 }
});

test("compost output, fertilizer use and soil NPK updates form one connected path",()=>{
 assert.ok(runtime.includes("extractComposterOutput(state)"));
 assert.ok(runtime.includes('output.itemId==="tfc:compost"'));
 assert.ok(runtime.includes('"tfc:compost":{name:"堆肥",nutrients:{nitrogen:20,potassium:20}}'));
 assert.ok(runtime.includes("const nextSoil=applyFertilizer(soil,fertilizer.nutrients)"));
 assert.ok(runtime.includes("writeWorldState(soilKey(block),nextSoil)"));
 assert.ok(runtime.includes("const fertilizer=FERTILIZER_PROFILES[held?.typeId]"));
});


test("breaking an expired crop clears its saved lifecycle state without granting harvest drops",()=>{
 const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const end=runtime.indexOf('const seeds=WILD_SEED_DROPS[brokenId]',start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start,"crop block-break handler must exist");
 assert.match(section,/const cropExpired=readWorldState\(cropStateKey\("crop_expired"\),false\)===true/);
 assert.match(section,/if\(canHarvestCrop\(profile,harvestAge\)\)/);
 assert.match(section,/const cropStateKinds=\["crop_progress","crop_quality","crop_yield_weight","crop_absorbed_nutrients","crop_expiry","crop_expired","crop_last_update","crop_update_journal","crop_spread_parent","crop_spread_used"\]/);
 assert.match(section,/world\.setDynamicProperty\(key,undefined\)/);
 assert.ok(section.indexOf('const cropExpired=')<section.indexOf('world.setDynamicProperty(key,undefined)'));
 assert.ok(section.indexOf('const cropQuality=')<section.indexOf('world.setDynamicProperty(key,undefined)'));
});


test("crop harvest and removal clear pending growth journals and stale spread metadata",()=>{
 const helperStart=runtime.indexOf("function prepareCropHarvestReset(block,nextAge)");
 const helperEnd=runtime.indexOf("function cropInteractUnlocked",helperStart);
 const helper=runtime.slice(helperStart,helperEnd);
 assert.match(helper,/const keys=\[[^\]]*"crop_update_journal","crop_spread_parent","crop_spread_used"\]/);
 assert.match(helper,/\["crop_update_journal",null\],\["crop_spread_parent",null\],\["crop_spread_used",null\]/);
 const breakStart=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const breakEnd=runtime.indexOf("const seeds=WILD_SEED_DROPS[brokenId]",breakStart);
 const cleanup=runtime.slice(breakStart,breakEnd);
 assert.match(cleanup,/const cropStateKinds=\[[^\]]*"crop_update_journal","crop_spread_parent","crop_spread_used"\]/);
});


test("crop tick caches the soil block for soil, water and support checks",()=>{
 const start=runtime.indexOf("function cropTick(block){");
 const end=runtime.indexOf("function fireTick(block)",start);
 const tick=runtime.slice(start,end);
 assert.ok(start>=0&&end>start,"crop tick function must exist");
 assert.equal(tick.split("block.below()").length-1,1,"crop tick should resolve the soil block once");
 assert.ok(tick.includes("evaluateCropNearbyRequirements(soilBlock,profile.requiresWater,profile.supportRequired)"));
 assert.ok(tick.includes("nearby.hasWater"));
 assert.ok(tick.includes("nearby.hasSupport"));
});

test("crop block ticking remains randomized and avoids per-tick crop simulation",()=>{
 const cropBlock=JSON.parse(readFileSync(new URL("../packs/behavior_pack/blocks/crop.json",import.meta.url),"utf8"));
 const tick=cropBlock["minecraft:block"].components["minecraft:tick"];
 assert.equal(tick.looping,true);
 assert.deepEqual(tick.interval_range,[12000,24000]);
});


test("soil reads avoid repeated substrate and biome sampling after metadata is persisted",()=>{
 const start=runtime.indexOf("function readSoil(block,savedInput){");
 const end=runtime.indexOf("function soilTick(block)",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start,"readSoil function must exist");
 assert.ok(section.includes("const needsSubstrate=saved.soilType==null"));
 assert.ok(section.includes("const needsBiome=saved.fertilityClass==null||saved.rainfallMultiplier==null"));
 assert.ok(section.includes("if(needsSubstrate)substrate=block.below()?.typeId"));
 assert.ok(section.includes("if(needsBiome)biomeId=block.dimension.getBiome("));
});


test("soil tick initializes its clock with a first adjacent-water observation",()=>{
 const start=runtime.indexOf("function soilTick(block){");
 const end=runtime.indexOf("function evaluateCropNearbyRequirements(block,requiresWater,requiresSupport)",start);
 const section=runtime.slice(start,end);
 const scan=section.indexOf("for(const offset of SOIL_WATER_SCAN_OFFSETS)");
 const init=section.indexOf("if(soil.lastUpdateGameTick===null)");
 assert.ok(start>=0&&end>start,"soil tick function must exist");
 assert.ok(scan>=0&&init>scan,"initial water observation must precede the clock save");
 assert.ok(section.slice(init).includes("soil.nearbyWater=nextObservedWater"));
});test("crop inspection recovers a pending journal before reading crop lifecycle state",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked");
 const end=runtime.indexOf("async function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 const recovery=section.indexOf("recoverPendingCropJournalAboveSoil(soilBlock)");
 const lifecycle=section.indexOf("readWorldState(posKey(block,\"crop_expired\"),false)");
 assert.ok(recovery>=0&&lifecycle>recovery);
});
test("crop harvest rechecks and recovers pending journal after the async form before resetting state",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked");
 const end=runtime.indexOf("async function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 const form=section.indexOf("await form.show(player)");
 const secondRecovery=section.indexOf("recoverPendingCropJournalAboveSoil(soilBlock)",form);
 const reset=section.indexOf("prepareCropHarvestReset(block,");
 assert.ok(form>=0&&secondRecovery>form&&reset>secondRecovery);
 assert.ok(section.includes("作物データの復旧中です。収穫を中止しました。"));
});
test("soil tick refuses to overwrite a malformed pending crop journal",()=>{
 const start=runtime.indexOf("function recoverPendingCropJournalAboveSoil");
 const end=runtime.indexOf("function soilTick",start);
 const section=runtime.slice(start,end);
 assert.ok(section.includes("readCropTickJournal(key)"));
 assert.ok(section.includes("if(!pendingResult.valid)"));
 assert.ok(section.includes("return false"));
 assert.ok(section.indexOf("if(!pendingResult.valid)")<section.indexOf("applyCropTickJournal(crop,pendingResult.journal)"));
});
test("soil tick reuses its persisted state snapshot instead of reading the same dynamic property twice",()=>{
 const start=runtime.indexOf("function readSoil(block,savedInput)");
 const end=runtime.indexOf("function recoverPendingCropJournalAboveSoil",start);
 const reader=runtime.slice(start,end);
 assert.ok(reader.includes("const raw=savedInput??readWorldState(soilKey(block),{})"));
 assert.ok(reader.includes("const saved=raw&&typeof raw===\"object\"&&!Array.isArray(raw)?raw:{}"));
 const tickStart=runtime.indexOf("function soilTick(block)");
 const tickEnd=runtime.indexOf("function evaluateCropNearbyRequirements",tickStart);
 const tick=runtime.slice(tickStart,tickEnd);
 assert.equal((tick.match(/readWorldState\(soilKey\(block\),\{\}\)/g)||[]).length,1);
 assert.ok(tick.includes("readSoil(block,rawSoilState)"));
});

test("soil tick skips duplicate callbacks before scanning adjacent water",()=>{
 const start=runtime.indexOf("function soilTick(block){");
 const end=runtime.indexOf("function evaluateCropNearbyRequirements(block,requiresWater,requiresSupport)",start);
 const section=runtime.slice(start,end);
 const guard=section.indexOf("if(soil.lastUpdateGameTick!==null&&elapsedHours<=0)return");
 const scan=section.indexOf("for(const offset of SOIL_WATER_SCAN_OFFSETS");
 const write=section.indexOf("writeWorldState(soilKey(block),next)");
 assert.ok(guard>=0&&scan>guard&&write>scan);
});test("soil updates recover pending crop journals before reading or writing soil",()=>{
 const helperStart=runtime.indexOf("function recoverPendingCropJournalAboveSoil(soilBlock)");
 const helperEnd=runtime.indexOf("function soilTick(block)",helperStart);
 const helper=runtime.slice(helperStart,helperEnd);
 const soilStart=runtime.indexOf("function soilTick(block)");
 const soilEnd=runtime.indexOf("function evaluateCropNearbyRequirements(block,requiresWater,requiresSupport)",soilStart);
 const soilTick=runtime.slice(soilStart,soilEnd);
 assert.ok(helperStart>=0&&helperEnd>helperStart);
 assert.ok(helper.includes('crop?.typeId!=="tfc:crop"'));
 assert.ok(helper.includes('crop.permutation.getState("tfc:part")==="upper"'));
 assert.ok(helper.includes("readCropTickJournal(key)"));
 assert.ok(helper.includes("applyCropTickJournal(crop,pendingResult.journal)"));
 assert.ok(soilTick.indexOf("recoverPendingCropJournalAboveSoil(block)")<soilTick.indexOf("readSoil(block,rawSoilState)"));
 assert.ok(soilTick.includes("if(!recoverPendingCropJournalAboveSoil(block))return"));
});

test("farmland fertilizer and planting interactions recover pending crop journals first",()=>{
 const start=runtime.indexOf("async function farmlandInteract(player,block)");
 const end=runtime.indexOf("function fireTick(block)",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.ok(section.indexOf("recoverPendingCropJournalAboveSoil(block)")<section.indexOf("readSoil(block)"));
 assert.ok(section.includes("作物データの復旧中です"));
});


test("hoe conversion recovers pending crop journals before replacing farmland state",()=>{
 const start=runtime.indexOf('world.afterEvents.playerInteractWithBlock.subscribe(event=>{');
 const end=runtime.indexOf('world.afterEvents.playerSpawn.subscribe',start);
 const section=runtime.slice(start,end);
 const guard=section.indexOf("recoverPendingCropJournalAboveSoil(block)");
 const soilRead=section.indexOf("readSoil(block)");
 const replace=section.indexOf('block.setType("tfc:farmland")');
 assert.ok(start>=0&&end>start);
 assert.ok(guard>=0&&soilRead>guard&&replace>guard);
});


test("crop harvest reset clears all per-crop lifecycle and spread metadata before outputs",()=>{
 const start=runtime.indexOf("function prepareCropHarvestReset(block,nextAge)");
 const end=runtime.indexOf("async function cropInteractUnlocked",start);
 const helper=runtime.slice(start,end);
 const required=["crop_progress","crop_quality","crop_yield_weight","crop_absorbed_nutrients","crop_expiry","crop_expired","crop_last_update","crop_update_journal","crop_spread_parent","crop_spread_used"];
 for(const key of required)assert.ok(helper.includes('"'+key+'"'),"harvest reset must clear "+key);
 const commitAge=helper.indexOf("withState(\"tfc:age\",nextAge)");
 assert.ok(helper.indexOf("for(const [kind,value] of reset)")<commitAge);
});

test("failed crop output delivery rolls back harvest state and does not consume the crop",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked");
 const end=runtime.indexOf("async function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 assert.ok(section.includes("const delivery= giveCropOutputs(player,[[harvestItem,yieldCount]])"));
 assert.ok(section.includes("if(delivery!==true)"));
 assert.ok(section.includes("delivery===false"));
 assert.ok(section.includes("const delivery=giveCropOutputs(player,[[profile.harvest,yieldCount],[profile.seed,1]])"));
 assert.ok(section.includes("if(delivery!==true)"));
});

test("two-block crop removal always anchors metadata cleanup at the lower half",()=>{
 const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const end=runtime.indexOf("const seeds=WILD_SEED_DROPS[brokenId]",start);
 const section=runtime.slice(start,end);
 assert.ok(section.includes('const cropAnchorY=event.block.location.y+breakPlan.anchorYOffset'));
 assert.ok(section.includes('y:event.block.location.y+breakPlan.counterpartYOffset'));
 assert.ok(section.includes('if(profile?.twoBlock){'));
 assert.ok(section.includes('if(canHarvestCrop(profile,harvestAge))'));
});

test("upper half of a two-block crop cannot duplicate harvest drops",()=>{
 const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const end=runtime.indexOf("const seeds=WILD_SEED_DROPS[brokenId]",start);
 const section=runtime.slice(start,end);
 const drop=section.indexOf("spawnBreakDrop(player,harvestItem,amount,event.block.location)");
 const guard=section.indexOf("if(canHarvestCrop(profile,harvestAge))");
 assert.ok(guard>=0&&drop>guard);
 assert.ok(section.includes("harvestAge=counterpart.harvestAge"));
});


test("new crop planting clears any stale update journal at the reused position",()=>{
 const start=runtime.indexOf("async function farmlandInteract");
 const end=runtime.indexOf("function ",start+20);
 const section=runtime.slice(start,end>start?end:undefined);
 assert.ok(section.includes('["crop_update_journal",null]'));
 assert.ok(section.indexOf('["crop_update_journal",null]')<section.indexOf('if(!writeWorldState(posKey(top,key),value))'));
});

test("failed harvest reports incomplete persistent-state rollback",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked");
 const end=runtime.indexOf("async function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 assert.equal((section.match(/if\(!restored\)console\.warn\("\[TFC-Bedrook\] crop harvest rollback incomplete:/g)||[]).length,2);
 assert.equal((section.match(/収穫物を渡せず、作物データの復旧にも失敗しました/g)||[]).length,1);
});

test("harvest reset logs incomplete rollback when a persistent write fails",()=>{
 const start=runtime.indexOf("function prepareCropHarvestReset(block,nextAge)");
 const end=runtime.indexOf("async function cropInteractUnlocked",start);
 const section=runtime.slice(start,end);
 assert.ok(section.includes('if(!restore())console.warn("[TFC-Bedrook] crop harvest reset rollback incomplete:'));
});


test("breaking either farmland block variant removes its coordinate-bound soil metadata",()=>{
 const start=runtime.indexOf("world.afterEvents.playerBreakBlock.subscribe(event=>{");
 const end=runtime.indexOf("});system.beforeEvents.startup.subscribe",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.ok(section.includes('brokenId==="tfc:farmland"||brokenId==="minecraft:farmland"'));
 assert.ok(section.includes('"tfc:soil:"+player.dimension.id+":"+Math.floor(event.block.location.x)'));
 assert.ok(section.includes("world.setDynamicProperty(soilStateKey,undefined)"));
});

test("farmland soil metadata cleanup is independent from crop metadata cleanup",()=>{
 const start=runtime.indexOf("world.afterEvents.playerBreakBlock.subscribe(event=>{");
 const end=runtime.indexOf("});system.beforeEvents.startup.subscribe",start);
 const section=runtime.slice(start,end);
 const soilCleanup=section.indexOf("world.setDynamicProperty(soilStateKey,undefined)");
 const cropCleanup=section.indexOf("for(const kind of cropStateKinds)");
 assert.ok(soilCleanup>=0&&cropCleanup>soilCleanup);
});


test("world state null writes delete the dynamic property instead of persisting the string null",()=>{
 const start=runtime.indexOf("function writeWorldState(key,value){");
 const end=runtime.indexOf("\n",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.ok(section.includes("value===null?undefined:JSON.stringify(value)"));
});


test("crop harvest rollback restores exact raw metadata including previously absent properties",()=>{
 const start=runtime.indexOf("function prepareCropHarvestReset(block,nextAge){");
 const end=runtime.indexOf("async function cropInteractUnlocked",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/world\.getDynamicProperty\(key\)/);
 assert.match(section,/world\.setDynamicProperty\(posKey\(block,kind\),raw\)/);
 assert.doesNotMatch(section,/readWorldState\(posKey\(block,kind\)/);
});


test("failed crop planting removes partially initialized metadata only after block rollback",()=>{
 const start=runtime.indexOf("async function farmlandInteract(player,block){");
 const end=runtime.indexOf("\nfunction currentTemperatureC",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/if\(blockRolledBack\)\{[\s\S]*?for\(const kind of \["crop_progress","crop_quality","crop_yield_weight","crop_absorbed_nutrients","crop_expiry","crop_expired","crop_last_update","crop_update_journal","crop_spread_parent","crop_spread_used"\]\)/);
 assert.ok(section.indexOf("if(blockRolledBack)")<section.indexOf("world.setDynamicProperty(posKey(top,kind),undefined)"));
 assert.ok(section.indexOf("world.setDynamicProperty(posKey(top,kind),undefined)")<section.indexOf("give(player,seedProfile.seed,1)"));
});

test("paired crop cleanup requires the expected upper or lower part, not only a matching crop type",()=>{
 const start=runtime.indexOf("playerBreakBlock.subscribe(event=>{");
 const end=runtime.indexOf("});system.beforeEvents.startup.subscribe",start);
 const section=runtime.slice(start,end);
 assert.match(section,/resolveTwoBlockCropBreak\(\{part,cropType,age\}\)/);
 assert.match(section,/otherPart:other\?\.typeId==="tfc:crop"\?other\.permutation\.getState\("tfc:part"\):null/);
 assert.match(section,/if\(counterpart\.counterpartMatches&&other\)try\{other\.setType\("minecraft:air"\);\}/);
});


test("crop journal validates soil and paired upper block before writing persistent state",()=>{
 const start=runtime.indexOf("function applyCropTickJournal(block,journal){");
 const end=runtime.indexOf("\\nfunction cropTick(block)",start);
 const section=runtime.slice(start,end);
 const preflight=section.indexOf("let soilBlock,upperBlock=null");
 const writes=section.indexOf("const writes=[");
 const firstWrite=section.indexOf("for(const [stateKey,value] of writes)");
 assert.ok(preflight>=0&&writes>preflight&&firstWrite>writes);
 assert.match(section,/if\(!soilBlock\)return false/);
 assert.match(section,/upperBlock\.typeId!=="tfc:crop"\|\|upperBlock\.permutation\.getState\("tfc:part"\)!=="upper"/);
});


test("crop nutrient demand totals are precomputed once instead of reduced on every crop tick",()=>{
 assert.match(runtime,/const CROP_NUTRIENT_DEMAND_TOTALS=Object\.freeze\(Object\.fromEntries\(/);
 assert.match(runtime,/Object\.entries\(CROP_PROFILES\)\.map\(\(\[cropType,profile\]\)=>\[/);
 assert.match(runtime,/const nutrientsForGrowth=CROP_NUTRIENT_DEMAND_TOTALS\[cropType\]\?\?0/);
 assert.doesNotMatch(runtime,/const nutrientsForGrowth=Object\.values\(profile\.nutrientDemand/);
});


test("agriculture neighborhood scans reuse fixed offset tables without changing scan ranges",()=>{
 assert.match(runtime,/const SOIL_WATER_SCAN_OFFSETS=Object\.freeze\(Array\.from\(\{length:25\}/);
 assert.match(runtime,/const CROP_WATER_SCAN_OFFSETS=Object\.freeze\(/);
 assert.match(runtime,/const CROP_SUPPORT_SCAN_OFFSETS=Object\.freeze\(/);
 assert.match(runtime,/for\(const offset of SOIL_WATER_SCAN_OFFSETS\)/);
 assert.match(runtime,/for\(const offset of CROP_WATER_SCAN_OFFSETS\)/);
 assert.match(runtime,/const isSupportOffset=offset\.y>=0&&\(offset\.y<=1\)/);
 assert.doesNotMatch(runtime,/for\(const dy of \[0,-1,1\]\)/);
 const supportStart=runtime.indexOf("function hasCropSupport(block){");
 const supportEnd=runtime.indexOf("\\nasync function farmlandInteract",supportStart);
 const supportSection=runtime.slice(supportStart,supportEnd);
 assert.doesNotMatch(supportSection,/for\(const \[dx,dz\] of/);
});

test("crop tick carries the soil weather clock through its nutrient journal",()=>{
 const start=runtime.indexOf("function cropTick(block){");
 const end=runtime.indexOf("function fireTick",start);
 const section=runtime.slice(start,end);
 assert.ok(section.includes("soil=readSoil(soilBlock)"));
 assert.ok(section.includes("const nutrientCycle=advanceCropNutrientCycle(soil,profile,seasonalElapsedHours,growthDelta,absorbed)"));
 assert.ok(section.includes("soil=nutrientCycle.soil"));
 assert.ok(section.includes("version:1,soil,absorbed:nutrientCycle.absorbed"));
 assert.ok(section.includes("if(!applyCropTickJournal(block,update))"));
});

test("crop journal skips unchanged dynamic properties without changing deletion semantics",()=>{
 const helperStart=runtime.indexOf("function writeWorldStateIfChanged(key,value){");
 const helperEnd=runtime.indexOf("\\n",helperStart);
 const helper=runtime.slice(helperStart,helperEnd);
 assert.ok(helperStart>=0&&helperEnd>helperStart);
 assert.ok(helper.includes("world.getDynamicProperty(key)===serialized"));
 assert.ok(helper.includes("world.setDynamicProperty(key,serialized)"));
 assert.ok(helper.includes("value===null?undefined:JSON.stringify(value)"));
 const journalStart=runtime.indexOf("function applyCropTickJournal(block,journal){");
 const journalEnd=runtime.indexOf("\\nfunction cropTick(block)",journalStart);
 const journal=runtime.slice(journalStart,journalEnd);
 assert.ok(journal.includes("writeWorldStateIfChanged(stateKey,value)"));
 assert.ok(!journal.includes("writeWorldState(stateKey,value)"));
});

test("unchanged-state write optimization is shared by crop journals and branch state",()=>{
 const helperStart=runtime.indexOf("function writeWorldStateIfChanged(key,value){");
 const helperEnd=runtime.indexOf("\\n",helperStart);
 const before=runtime.slice(0,helperStart);
 const after=runtime.slice(helperEnd);
 assert.ok(before.includes("function writeWorldState(key,value){"));
 assert.ok(after.includes("function applyCropTickJournal(block,journal){"));
 assert.ok((runtime.match(/writeWorldStateIfChanged\(/g)||[]).length>=4);
});


test("unused crop spread metadata is not initialized for new crops",()=>{
 const start=runtime.indexOf("async function farmlandInteract(player,block){");
 const end=runtime.indexOf("\nfunction currentTemperatureC",start);
 const section=runtime.slice(start,end);
 const initial=section.slice(section.indexOf("const initialCropState=["),section.indexOf("];",section.indexOf("const initialCropState=["))+2);
 assert.ok(initial.includes('["crop_update_journal",null]'));
 assert.doesNotMatch(initial,/crop_spread_parent|crop_spread_used/);
});
test("legacy crop spread metadata is deleted on harvest with rollback preservation",()=>{
 const start=runtime.indexOf("function prepareCropHarvestReset(block,nextAge){");
 const end=runtime.indexOf("async function cropInteractUnlocked",start);
 const section=runtime.slice(start,end);
 assert.match(section,/const keys=\[[\s\S]*?"crop_spread_parent","crop_spread_used"/);
 assert.match(section,/\["crop_spread_parent",null\],\["crop_spread_used",null\]/);
 assert.match(section,/kind==="crop_spread_parent"\|\|kind==="crop_spread_used"\?writeWorldStateIfChanged/);
 assert.match(section,/world\.setDynamicProperty\(posKey\(block,kind\),raw\)/);
});
test("two-block crop upper half is validated and removed before output delivery",()=>{
 const start=runtime.indexOf("function removeTwoBlockCropUpperForHarvest");
 const end=runtime.indexOf("function prepareCropHarvestReset",start);
 const helper=runtime.slice(start,end);
 assert.match(helper,/upper\.typeId!=="tfc:crop"/);
 assert.match(helper,/getState\("tfc:part"\)!=="upper"/);
 assert.match(helper,/getState\("tfc:crop_type"\)!==cropType/);
 assert.ok(helper.indexOf("upper.setType(\"minecraft:air\")")<helper.indexOf("return ()=>"));
 const harvestStart=runtime.indexOf("async function cropInteractUnlocked");
 const harvestEnd=runtime.indexOf("async function cropInteract(player,clicked)",harvestStart);
 const harvest=runtime.slice(harvestStart,harvestEnd);
 assert.ok(harvest.indexOf("removeTwoBlockCropUpperForHarvest(block,cropType)")<harvest.indexOf("giveCropOutputs(player,[[profile.harvest,yieldCount],[profile.seed,1]]"));
});
test("failed two-block crop harvest restores upper and lower crop state",()=>{
 const start=runtime.indexOf("function removeTwoBlockCropUpperForHarvest");
 const end=runtime.indexOf("function prepareCropHarvestReset",start);
 const helper=runtime.slice(start,end);
 assert.match(helper,/return\s*\(\)=>\s*\{/);
 assert.match(helper,/upper\.setType\("tfc:crop"\)/);
 const harvestStart=runtime.indexOf("async function cropInteractUnlocked");
 const harvestEnd=runtime.indexOf("async function cropInteract(player,clicked)",harvestStart);
 const harvest=runtime.slice(harvestStart,harvestEnd);
 assert.match(harvest,/const upperRestored=restoreUpper\(\);const cropRestored=rollback\(\);/);
 assert.match(harvest,/const restored=upperRestored&&cropRestored/);
});
test("legacy crop spread metadata remains included in diagnostics and break cleanup",()=>{
 const start=runtime.indexOf("world.afterEvents.playerBreakBlock.subscribe(event=>{");
 const end=runtime.indexOf("});system.beforeEvents.startup.subscribe",start);
 const section=runtime.slice(start,end);
 assert.match(section,/crop_spread_parent/);
 assert.match(section,/crop_spread_used/);
 assert.match(runtime,/crop_spread_parent/);
 assert.match(runtime,/crop_spread_used/);
});

test("crop water and trellis requirements share one bounded neighborhood scan",()=>{
 const start=runtime.indexOf("function evaluateCropNearbyRequirements(block,requiresWater,requiresSupport){");
 const end=runtime.indexOf("\nasync function farmlandInteract",start);
 const helper=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.ok(helper.includes("for(const offset of CROP_WATER_SCAN_OFFSETS)"));
 assert.ok(helper.includes("isSupportOffset&&nearby.typeId===\"tfc:trellis\""));
 assert.ok(helper.includes("if(hasWater&&hasSupport)break"));
 assert.ok(helper.includes("minecraft:flowing_water"));
 assert.doesNotMatch(runtime,/hasFreshWaterAdjacent\(|hasCropSupport\(/);
});
test("planting, crop inspection, and crop ticks use the shared nearby-requirement scan",()=>{
 assert.ok(runtime.includes("evaluateCropNearbyRequirements(block,seedProfile.requiresWater,seedProfile.supportRequired)"));
 assert.ok(runtime.includes("evaluateCropNearbyRequirements(block.below(),profile.requiresWater,profile.supportRequired)"));
 assert.ok(runtime.includes("evaluateCropNearbyRequirements(soilBlock,profile.requiresWater,profile.supportRequired)"));
});

test("agriculture tick profiling samples one in 64 callbacks without changing tick handlers",()=>{
 assert.match(runtime,/let agricultureTickSampleCounter=0;/);
 assert.match(runtime,/agricultureTickSampleCounter%64!==0/);
 assert.match(runtime,/recordRuntimeTask\(name\+"-sample-1-of-64",startedAt,failed\)/);
 assert.match(runtime,/onTick:a=>runSampledAgricultureTick\("soil-hydration-tick",\(\)=>soilTick\(a\.block\)\)/);
 assert.match(runtime,/onTick:a=>runSampledAgricultureTick\("crop-growth-tick",\(\)=>cropTick\(a\.block\)\)/);
});
test("sampled agriculture profiling records failures and rethrows original tick errors",()=>{
 const start=runtime.indexOf("function runSampledAgricultureTick(name,callback){");
 const end=runtime.indexOf("\nfunction cropTick(block)",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/try\{callback\(\);\}catch\(error\)\{failed=true;throw error;\}finally\{recordRuntimeTask/);
 assert.match(section,/agricultureTickSampleCounter%64!==0/);
});

test("readSoil treats null and primitive saved JSON as empty soil state",()=>{
 const start=runtime.indexOf("function readSoil(block,savedInput)");
 const end=runtime.indexOf("\nfunction ",start+10);
 const reader=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(reader,/const saved=raw&&typeof raw==="object"&&!Array\.isArray\(raw\)\?raw:\{\}/);
 assert.match(reader,/createSoilState\(\{\.\.\.saved/);
});
test("soil tick snapshot remains safe when persisted soil JSON is not an object",()=>{
 assert.match(runtime,/const rawSoilState=readWorldState\(soilKey\(block\),\{\}\);/);
 assert.match(runtime,/readSoil\(block,rawSoilState\)/);
 assert.match(runtime,/const saved=raw&&typeof raw==="object"&&!Array\.isArray\(raw\)\?raw:\{\}/);
});

test("crop tick sanitizes persisted quality, yield weight, and progress before journaling",()=>{
 assert.match(runtime,/function readCropNumber\(block,field,fallback,min,max\)/);
 assert.match(runtime,/let quality=readCropNumber\(block,"crop_quality",1,0,1\)/);
 assert.match(runtime,/let weight=readCropNumber\(block,"crop_yield_weight",0,0,1000000\)/);
 assert.match(runtime,/let progress=readCropNumber\(block,"crop_progress",0,0,99\.999999\)/);
});
test("malformed crop numeric state cannot create an invalid crop journal payload",()=>{
 const start=runtime.indexOf("function readCropNumber(block,field,fallback,min,max)");
 const end=runtime.indexOf("\nfunction cropTick(block)",start);
 const helper=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(helper,/typeof value==="number"&&Number\.isFinite\(value\)/);
 assert.match(helper,/Math\.min\(max,Math\.max\(min,value\)\)/);
});

test("crop tick accounts for time spent mature during a long elapsed update",()=>{
 assert.match(runtime,/const growthAllocation=calculateCropGrowthAllocation\(age,progress,growthPoints,3,100\)/);
 assert.match(runtime,/const remainingGrowthPoints=growthAllocation\.remainingGrowthPoints/);
 assert.match(runtime,/const hoursToMaturity=cropCanGrow&&evaluation\.growthMultiplier>0\?remainingGrowthPoints\/\(CROP_GROWTH_POINTS_PER_HOUR\*evaluation\.growthMultiplier\):elapsedHours/);
 assert.match(runtime,/const matureElapsedHours=growing\?Math\.max\(0,elapsedHours-hoursToMaturity\):0/);
 assert.match(runtime,/matureElapsedHours,totalGrowthDelta,growthDelta\}\)/);
});

test("crop yield nutrient quality uses capped actual growth rather than uncapped potential growth",()=>{
 assert.match(runtime,/const growthDelta=growthAllocation\.growthDelta/);
 assert.match(runtime,/calculateCropTotalGrowthDelta\(seasonalElapsedHours\/576,nutrientCycle\.totalConsumed,nutrientsForGrowth\)/);
 assert.doesNotMatch(runtime,/calculateCropTotalGrowthDelta\(growthPoints\/100,/);
});

test("crop nutrient uptake time stops at maturity within a long elapsed update",()=>{
 assert.match(runtime,/const activeGrowthHours=cropCanGrow\?Math\.min\(elapsedHours,hoursToMaturity\):0/);
 assert.match(runtime,/advanceCropNutrientCycle\(soil,profile,seasonalElapsedHours,growthDelta,absorbed\)/);
 assert.match(runtime,/advanceCropNutrientCycle\(soil,profile,activeGrowthHours,growthDelta,absorbed\)/);
 assert.match(runtime,/advanceCropGrowthProgress\(progress,evaluation\.growthMultiplier,CROP_GROWTH_POINTS_PER_HOUR\*activeGrowthHours\)/);
 assert.match(runtime,/soil\.hydration=Math\.max\(0,soil\.hydration-2\*evaluation\.growthMultiplier\*activeGrowthHours\)/);
});


test("crop growth progress and hydration consumption stop at maturity during long updates",()=>{
 const start=runtime.indexOf("function cropTick(block){");
 const end=runtime.indexOf("function fireTick(block)",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/const activeGrowthHours=cropCanGrow\?Math\.min\(elapsedHours,hoursToMaturity\):0/);
 assert.match(section,/advanceCropGrowthProgress\(progress,evaluation\.growthMultiplier,CROP_GROWTH_POINTS_PER_HOUR\*activeGrowthHours\)/);
 assert.match(section,/soil\.hydration=Math\.max\(0,soil\.hydration-2\*evaluation\.growthMultiplier\*activeGrowthHours\)/);
 assert.doesNotMatch(section,/advanceCropGrowthProgress\(progress,evaluation\.growthMultiplier,CROP_GROWTH_POINTS_PER_HOUR\*elapsedHours\)/);
 assert.doesNotMatch(section,/soil\.hydration-2\*evaluation\.growthMultiplier\*elapsedHours/);
});

test("crop block exposes a persisted healthy/dead condition state",()=>{
 const block=JSON.parse(readFileSync(new URL("../packs/behavior_pack/blocks/crop.json",import.meta.url),"utf8"))["minecraft:block"];
 assert.deepEqual(block.description.states["tfc:condition"],["healthy","dead"]);
 assert.ok(runtime.includes('.withState("tfc:condition","healthy")'));
 assert.ok(runtime.includes('const condition=journal.expired?"dead":"healthy"'));
 assert.ok(runtime.includes('.withState("tfc:condition",condition)'));
});

test("crop status preview uses the same quality-scaled yield bases as actual harvest",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked(player,clicked){");
 const end=runtime.indexOf("async function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 assert.ok(section.includes("const estimatedHarvestYield=canHarvest?(profile.pickable?calculatePickableCropYield(quality,0.5):calculateStandardCropYield(quality,0.5)):0;"));
 assert.ok(section.includes("const estimatedHarvestYield=canHarvest?(profile.pickable?calculatePickableCropYield(quality,0.5):calculateStandardCropYield(quality,0.5)):0;"));
 assert.ok(section.includes('"収穫見込み: "+(canHarvest?estimatedHarvestYield+"個":"未成熟")'));
 assert.ok(section.includes('"収穫後: "+(canHarvest?harvestSeedNote:"成熟後に表示")'));
 assert.ok(section.includes('const yieldCount=calculatePickableCropYield(currentQuality)'));
 assert.ok(section.includes('const yieldCount=calculateStandardCropYield(currentQuality)'));
});
test("pickable harvest preview does not promise a seed while normal harvest returns one",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked(player,clicked){");
 const end=runtime.indexOf("async function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 const pickable=section.indexOf("if(profile.pickable){");
 const regular=section.indexOf("const delivery=giveCropOutputs(player,[[profile.harvest,yieldCount],[profile.seed,1]])");
 assert.ok(pickable>=0&&regular>pickable);
 assert.ok(section.includes('const harvestSeedNote=profile.pickable?"種の追加回収なし（株を残して摘み取り）":"種を1個回収"'));
});


test("harvest reset clears crop-local nutrient history without restoring soil reserves",()=>{
 const helperStart=runtime.indexOf("function prepareCropHarvestReset(block,nextAge)");
 const helperEnd=runtime.indexOf("async function cropInteractUnlocked",helperStart);
 assert.ok(helperStart>=0&&helperEnd>helperStart);
 const helper=runtime.slice(helperStart,helperEnd);
 for(const field of ["crop_progress","crop_quality","crop_yield_weight","crop_absorbed_nutrients","crop_expiry","crop_expired","crop_last_update"]){
  assert.ok(helper.includes('"'+field+'"'),field+" must reset for the next crop cycle");
 }
 assert.match(helper,/\["crop_absorbed_nutrients",\{nitrogen:0,phosphorus:0,potassium:0\}\]/);
 assert.doesNotMatch(helper,/soil_(?:nitrogen|phosphorus|potassium)|writeSoil|writeWorldState\([^)]*soil/);
 assert.match(runtime,/const rollback=prepareCropHarvestReset\(block,1\)/);
 assert.match(runtime,/const rollback=prepareCropHarvestReset\(block,0\)/);
});

test("crop tick persists soil nutrient depletion and crop uptake in one recoverable journal",()=>{
 const start=runtime.indexOf("function cropTick(block)");
 const end=runtime.indexOf("function fireTick(block)",start);
 const tick=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(tick,/advanceCropNutrientCycle\(soil,profile,seasonalElapsedHours,growthDelta,absorbed\)/);
 assert.match(tick,/advanceCropNutrientCycle\(soil,profile,activeGrowthHours,growthDelta,absorbed\)/);
 assert.match(tick,/soil=nutrientCycle\.soil/);
 assert.match(tick,/absorbed:nutrientCycle\.absorbed/);
 assert.match(tick,/soil,absorbed:nutrientCycle\.absorbed/);
 assert.match(tick,/writeWorldState\(journalKey,update\)/);
 assert.match(tick,/applyCropTickJournal\(block,update\)/);
});


test("soil runtime applies only the previously observed nearby-water state to elapsed time",()=>{
 const start=runtime.indexOf("function soilTick(block){");
 const end=runtime.indexOf("function evaluateCropNearbyRequirements",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/world\.getDay\(\)\*24000\+world\.getTimeOfDay\(\)/);
 assert.match(section,/calculateElapsedSoilHours\(soil\.lastUpdateGameTick,nowGameTick\)/);
 assert.match(section,/integrateTfcWeatherRainfall\(WEATHER_HISTORY_LEDGER,soilDimensionId,soil\.lastUpdateGameTick,nowGameTick/);
 assert.match(section,/const priorNearbyWater=priorWaterObservationIsCurrent&&soil\.nearbyWater===true/);
 assert.match(section,/evaporationPerHour:priorNearbyWater\?0\.02:0\.15/);
 assert.match(section,/if\(priorNearbyWater\)next\.hydration=Math\.min\(100,next\.hydration\+0\.5\*elapsedHours\)/);
 assert.match(section,/next\.nearbyWater=nextObservedWater/);
 assert.match(section,/next\.nearbyWaterObservedGameTick=nowGameTick/);
 assert.match(section,/next\.lastUpdateGameTick=nowGameTick/);
 assert.match(section,/if\(!writeWorldState\(soilKey\(block\),next\)\)/);
});test("fruit plant climate prefers live soil hydration, then regional annual rainfall, then biome fallback",()=>{
 const start=runtime.indexOf("function fruitPlantClimate(block,plantId)");
 const end=runtime.indexOf("function syncFruitTreeSaplingBlock",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/if\(Number\.isFinite\(saved\?\.hydration\)\)hydration=Math\.max\(0,Math\.min\(100,saved\.hydration\)\)/);
 assert.match(section,/else if\(Number\.isFinite\(saved\?\.annualRainfallMm\)\)hydration=Math\.max\(0,Math\.min\(60,Math\.round\(saved\.annualRainfallMm\/10\)\)\)/);
 assert.ok(section.indexOf("saved?.hydration")<section.indexOf("saved?.annualRainfallMm"));
 assert.ok(section.indexOf("composterAverageRainfallMm(biomeId)")<section.indexOf("saved?.annualRainfallMm"));
});

test("soil clock initializes without retroactive weather simulation and ignores duplicate callbacks",()=>{
 const start=runtime.indexOf("function soilTick(block){");
 const end=runtime.indexOf("function evaluateCropNearbyRequirements",start);
 const section=runtime.slice(start,end);
 assert.match(section,/if\(soil\.lastUpdateGameTick===null\)\{[\s\S]*?soil\.nearbyWater=nextObservedWater[\s\S]*?writeWorldState\(soilKey\(block\),soil\)[\s\S]*?return;/);
 assert.match(section,/if\(soil\.lastUpdateGameTick!==null&&elapsedHours<=0\)return;/);
});


test("soil weather simulation treats unavailable water neighbors as unknown and retains the clock on write failure",()=>{
 const start=runtime.indexOf("function soilTick(block){");
 const end=runtime.indexOf("function evaluateCropNearbyRequirements",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 const waterScan=section.indexOf("for(const offset of SOIL_WATER_SCAN_OFFSETS)");
 const guardedRead=section.indexOf("try{",waterScan);
 const catchRead=section.indexOf("}catch{waterScanComplete=false;}",guardedRead);
 assert.ok(waterScan>=0&&guardedRead>waterScan&&catchRead>guardedRead,"unloaded neighboring chunks must mark the observation unknown");
 assert.match(section,/if\(!b\)\{waterScanComplete=false;continue;\}/);
 const clockAdvance=section.indexOf("next.lastUpdateGameTick=nowGameTick");
 const save=section.indexOf("writeWorldState(soilKey(block),next)",clockAdvance);
 assert.ok(clockAdvance>=0&&save>clockAdvance);
 assert.match(section,/if\(!writeWorldState\(soilKey\(block\),next\)\)console\.warn\([^\n]*clock retained/);
 assert.doesNotMatch(section,/catch\{[^}]*lastUpdateGameTick=nowGameTick/);
});test("soil runtime delegates hemisphere-aware seasonal rainfall to the weather-history integration",()=>{
 assert.match(runtime,/integrateTfcWeatherRainfall\(WEATHER_HISTORY_LEDGER,soilDimensionId,soil\.lastUpdateGameTick,nowGameTick,\{rainVariance:soil\.rainfallVariance,isNorthernHemisphere:isTfcNorthernHemisphere\(block\.location\.z\),regionalMultiplier:soil\.rainfallMultiplier\}\)/);
 assert.match(runtime,/import \{ integrateTfcWeatherRainfall \} from "\.\/core\/tfc-weather-integration\.mjs"/);
});


test("berry bush spreading only selects destinations with suitable local climate",()=>{
 const start=runtime.indexOf("function trySpreadBerryBush(block,plantId,profile,state){");
 const end=runtime.indexOf("function fruitPlantTick(block,params={})",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/if\(!soilIds\.includes\(soil\?\.typeId\)\)continue/);
 assert.match(section,/const candidateClimate=fruitPlantClimate\(target,plantId\)/);
 assert.match(section,/if\(candidateClimate\.suitable\)candidates\.push\(target\)/);
 assert.match(section,/if\(height<profile\.maxHeight\)\{/,"vertical growth must stop at the species-specific maximum height");
 assert.match(section,/for\(let y=1;y<profile\.maxHeight;y\+\+\)/,"upper stack scan must be bounded by maxHeight");
 assert.match(section,/for\(let y=1;y<profile\.maxHeight&&height<profile\.maxHeight;y\+\+\)/,"lower stack scan must not exceed maxHeight");
 const chance=section.indexOf("if(Math.random()>=0.001)return false");
 const neighborScan=section.indexOf("block.dimension.getBlock");
 assert.ok(chance>=0&&neighborScan>chance,"rare spread roll must happen before expensive neighbor and climate scans");
});

test("crop planting validates measured space, fresh water and trellis support before consuming a seed",()=>{
 const start=runtime.indexOf("async function farmlandInteract(player,block){");
 const end=runtime.indexOf("\nfunction currentTemperatureC",start);
 const section=runtime.slice(start,end);
 const requirements=section.indexOf("evaluateCropNearbyRequirements(block,seedProfile.requiresWater,seedProfile.supportRequired)");
 const validation=section.indexOf("evaluateCropPlantingConditions(seedProfile,{availableSpace,hasFreshWater:isRice?hasRiceWater:nearby.hasWater,hasSupport:nearby.hasSupport})");
 const consume=section.indexOf("if(take(player,seedProfile.seed,1))");
 assert.ok(start>=0&&end>start);
 assert.ok(requirements>=0&&validation>requirements&&consume>validation,"all measured planting requirements must be checked before seed consumption");
 assert.match(section,/const availableSpace=isRice\?\(hasRiceWater\?1:0\):top\?\.isAir\?\(seedProfile\.twoBlock\?\(top\.above\(\)\?\.isAir\?2:1\):1\):0/);
 assert.match(section,/if\(!planting\.suitable\)\{[\s\S]*?return;\}if\(take\(player,seedProfile\.seed,1\)\)/);
});


test("rotten compost dead flag synchronizes crop and matching upper-half condition, with tick retry", () => {
 assert.match(runtime,/function syncCropConditionState\(block,condition\)/);
 assert.match(runtime,/syncCropConditionState\(block,"dead"\);\s*recordAchievement\(player,"world\.rotten_compost"\)/);
 const start=runtime.indexOf("function cropTick(block){");
 const end=runtime.indexOf("function fireTick(block)",start);
 const section=runtime.slice(start,end);
 assert.match(section,/if\(readWorldState\(posKey\(block,"crop_expired"\),false\)===true\)\{syncCropConditionState\(block,"dead"\);return;\}/);
 assert.match(runtime,/upper\.permutation\.withState\("tfc:condition",condition\)/);
});

test("async harvest revalidates the live crop season after the player confirms",()=>{
 const start=runtime.indexOf("async function cropInteractUnlocked(player,clicked){");
 const end=runtime.indexOf("async function cropInteract(player,clicked)",start);
 const section=runtime.slice(start,end);
 const form=section.indexOf("await form.show(player)");
 const liveCalendar=section.indexOf("getTfcCalendarDate(((world.getDay()%96)+96)%96)",form);
 const guard=section.indexOf("!currentSeasonEvaluation.canHarvest",form);
 const output=section.indexOf("giveCropOutputs(player,",form);
 assert.ok(form>=0&&liveCalendar>form&&guard>liveCalendar&&output>guard);
});

test("breaking a two-block crop at an unloaded chunk edge defers metadata cleanup and drops",()=>{
 const start=runtime.indexOf('if(brokenId==="tfc:crop"){');
 const end=runtime.indexOf('const seeds=WILD_SEED_DROPS[brokenId]',start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/let other=null, counterpartReadSucceeded=false;/);
 assert.match(section,/try\{other=player\.dimension\.getBlock\(otherLocation\);counterpartReadSucceeded=true;\}/);
 assert.match(section,/two-block crop counterpart unavailable; preserving crop metadata and deferring drops/);
 assert.match(section,/if\(counterpartReady\)for\(const kind of cropStateKinds\)/);
 assert.match(section,/if\(profile&&counterpartReady\)/);
 assert.doesNotMatch(section,/two-block crop counterpart unavailable at chunk boundary/);
 const readFailure=section.indexOf("counterpartReadSucceeded=false");
 const metadataCleanup=section.indexOf("if(counterpartReady)for(const kind of cropStateKinds)");
 assert.ok(metadataCleanup>readFailure,"metadata cleanup must be gated on successful counterpart resolution");
 assert.ok(section.indexOf("if(profile&&counterpartReady)")>metadataCleanup,"drops must be gated on successful counterpart resolution");
});


test("fruit plant climate uses the seasonal position temperature rather than annual mean only",()=>{
 const start=runtime.indexOf("function fruitPlantClimate(block,plantId)");
 const end=runtime.indexOf("function syncFruitTreeSaplingBlock",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/calculateTfcTemperatureAtPosition\(\{averageSeaLevelTemperatureC:biomeClimate\.meanAnnualTempC,y:(?:block|climateBlock)\.location\.y,z:(?:block|climateBlock)\.location\.z,dayOfYear:world\.getDay\(\),fractionOfDay:0\.5,randomA:0\.5,randomB:0\.5\}\)/);
 assert.doesNotMatch(section,/adjustTfcAverageTemperatureForElevation\(block\.location\.y,biomeClimate\.meanAnnualTempC\)/);
});


test("soil hydration recognizes both still and flowing water for nearby irrigation",()=>{
 const start=runtime.indexOf("function soilTick(block){");
 const end=runtime.indexOf("function isFreshWaterBlock(block)",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start,"soil tick must exist");
 assert.match(section,/b\.typeId==="minecraft:water"\|\|b\.typeId==="minecraft:flowing_water"/);
});
