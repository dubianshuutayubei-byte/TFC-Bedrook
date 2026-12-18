import { OFFICIAL_FAUNA_PROFILES, OFFICIAL_FAUNA_HABITAT_EXTENSIONS, OFFICIAL_LIVESTOCK_LIFECYCLE } from "../packs/behavior_pack/scripts/core/fauna-profiles.mjs";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import test from"node:test";import assert from"node:assert/strict";import{createAnimalState,createAnimalOffspringState,initializeAnimalLifeStage,canFeedAnimal,advanceAnimalFamiliarityDecay,syncAnimalHealth,advanceAnimalNeeds,feedAnimal,waterAnimal,canBreed,beginPregnancy,advancePregnancy,evaluateHabitat,evaluateFaunaSpawn,canProduce,recordProduct,canLayEgg,recordEggLaid,getOffspringCount} from"../packs/behavior_pack/scripts/core/fauna-service.mjs";
test("needs and age advance",()=>{const a=advanceAnimalNeeds(createAnimalState({species:"deer"}),2);assert.equal(a.ageDays,2);assert.equal(a.hunger,16);assert.equal(a.thirst,24);});
test("matured juvenile remains juvenile while Bedrock still reports the baby component",()=>{const baby=initializeAnimalLifeStage({species:"chicken",ageDays:10,lifeStage:"juvenile"},{isBaby:true,adultAgeDays:10});assert.equal(baby.lifeStage,"juvenile");const grown=initializeAnimalLifeStage({species:"chicken",ageDays:10,lifeStage:"juvenile"},{isBaby:false,adultAgeDays:10});assert.equal(grown.lifeStage,"adult");});
test("feeding and watering reduce needs",()=>{const a=feedAnimal({hunger:80,thirst:50},10);assert.equal(a.hunger,45);assert.equal(waterAnimal(a,20).thirst,25);});
test("breeding requires opposite-sex adults, familiarity, recent feeding and calendar cooldown",()=>{const p={adultAgeDays:10,requiredFamiliarity:30,breedingCooldownDays:1,currentDay:10,currentTime:10.5};const a={species:"deer",sex:"male",ageDays:20,lifeStage:"adult",familiarity:30,lastFedDay:10,lastFedAt:10.25,lastBreedAt:9};const b={...a,sex:"female"};assert.equal(canBreed(a,b,p),true);assert.equal(canBreed({...a,lastFedAt:9.4},b,p),false);assert.equal(canBreed({...a,lastBreedAt:10},b,p),false);assert.equal(canBreed({...a,fertilized:true},b,p),false);const started=beginPregnancy(b,a,p);assert.equal(started.started,true);assert.equal(started.animal.fertilized,true);assert.equal(started.animal.lastBreedAt,10.5);assert.equal(started.animal.lastFedDay,10);assert.equal(started.animal.lastFedAt,10.25);});
test("future-dated feeding records cannot satisfy the recent-feeding breeding requirement",()=>{const p={adultAgeDays:10,requiredFamiliarity:30,breedingCooldownDays:1,currentDay:10,currentTime:10.5};const a={species:"deer",sex:"male",ageDays:20,lifeStage:"adult",familiarity:30,lastFedDay:10,lastFedAt:11,lastBreedAt:9};const b={...a,sex:"female",lastFedAt:10.25};assert.equal(canBreed(a,b,p),false);});
test("pregnancy timer signals birth readiness",()=>{assert.equal(advancePregnancy({species:"deer",pregnancyDays:4},6,10).birthReady,true);});
test("habitat rejects unsuitable temperature",()=>{assert.deepEqual(evaluateHabitat({minTemperatureC:5},{temperatureC:0}).failures,["temperature_low"]);});

test("severe hunger and thirst gradually reduce animal health",()=>{const a=advanceAnimalNeeds({species:"deer",hunger:100,thirst:100,health:100},1);assert.equal(a.health,98);});
test("animal product cooldown is respected",()=>{const a=recordProduct({species:"cow",ageDays:40,familiarity:50},100);assert.equal(canProduce(a,{requiredFamiliarity:30,cooldownDays:5,currentDay:103}),false);assert.equal(canProduce(a,{requiredFamiliarity:30,cooldownDays:5,currentDay:105}),true);});

import { grazeAnimal } from "../packs/behavior_pack/scripts/core/fauna-service.mjs";
test("natural grazing reduces hunger without increasing familiarity",()=>{const a=grazeAnimal({species:"deer",hunger:50,familiarity:12},{hungerReduction:8});assert.equal(a.hunger,42);assert.equal(a.familiarity,12);});

test("animal health sync preserves damage instead of restoring full health",()=>{
 const damaged=syncAnimalHealth({species:"cow",health:100},6,10);
 assert.equal(damaged.health,60);
 const invalid=syncAnimalHealth(damaged,6,0);
 assert.equal(invalid.health,60);
});

test("product eligibility checks maturity, sex and cooldown",()=>{
 const cow={species:"minecraft_cow",sex:"female",ageDays:200,health:90,hunger:20,thirst:20,familiarity:40,lastProductAt:10};
 const rules={requiredSex:"female",minimumAgeDays:192,minimumHealth:50,maximumHunger:60,maximumThirst:60,cooldownDays:1,currentDay:11};
 assert.equal(canProduce(cow,rules),true);
 assert.equal(canProduce({...cow,sex:"male"},rules),false);
 assert.equal(canProduce({...cow,ageDays:100},rules),false);
 assert.equal(canProduce({...cow,health:20},rules),false);
 assert.equal(canProduce({...cow,hunger:80},rules),false);
 assert.equal(canProduce({...cow,lastProductAt:11},rules),false);
});

test("product eligibility rejects time moving backwards",()=>{
 assert.equal(canProduce({species:"cow",ageDays:200,lastProductAt:10},{currentDay:9}),false);
});

test("breeding rejects same-sex, immature, dead and already pregnant pairs",()=>{
 const p={adultAgeDays:10,requiredFamiliarity:20,breedingCooldownDays:2,currentDay:10,currentTime:10.5};
 const male={species:"deer",sex:"male",ageDays:20,lifeStage:"adult",familiarity:30,hunger:10,thirst:10,health:100,lastFedDay:10,lastBreedAt:8};
 const female={...male,sex:"female"};
 assert.equal(canBreed(male,female,p),true);
 assert.equal(canBreed(male,{...female,sex:"male"},p),false);
 assert.equal(canBreed({...male,ageDays:9},female,p),false);
 assert.equal(canBreed(male,{...female,health:0},p),false);
 assert.equal(canBreed(male,{...female,hunger:70},p),true);
 assert.equal(canBreed(male,{...female,thirst:70},p),true);
 assert.equal(canBreed(male,{...female,pregnancyDays:1},p),false);
});
test("breeding cooldown is enforced independently for both parents",()=>{
 const p={adultAgeDays:10,requiredFamiliarity:0,breedingCooldownDays:5,currentDay:20,currentTime:20};
 const male={species:"deer",sex:"male",lifeStage:"adult",ageDays:20,familiarity:1,hunger:0,thirst:0,lastFedDay:20,lastBreedAt:16};
 const female={...male,sex:"female",lastBreedAt:10};
 assert.equal(canBreed(male,female,p),false);
 assert.equal(canBreed({...male,lastBreedAt:15},female,p),true);
});
test("starting pregnancy records the mother's breeding time and blocks another pregnancy",()=>{
 const p={adultAgeDays:10,requiredFamiliarity:0,breedingCooldownDays:2,currentDay:20,currentTime:20};
 const mother={species:"deer",sex:"female",lifeStage:"adult",ageDays:20,familiarity:1,hunger:0,thirst:0,lastFedDay:20,lastBreedAt:18};
 const father={...mother,sex:"male"};
 const started=beginPregnancy(mother,father,p);
 assert.equal(started.started,true);
 assert.equal(started.animal.pregnancyDays,0.001);
 assert.equal(started.animal.lastBreedAt,20);
 assert.equal(started.animal.lastFedDay,20);
 assert.equal(canBreed(father,started.animal,p),false);
});
test("pregnancy progress never moves backwards",()=>{
 const result=advancePregnancy({species:"deer",pregnancyDays:4},-10,10);
 assert.equal(result.animal.pregnancyDays,4);
 assert.equal(result.birthReady,false);
});

test("official fauna habitat checks rainfall, forest density and water depth",()=>{
 const profile={minTemperatureC:-10,maxTemperatureC:20,minRainfall:100,maxRainfall:400,minForest:"edge",maxForest:"normal",belowSeaLevel:5,maxBrightness:8};
 const good=evaluateHabitat(profile,{temperatureC:10,rainfall:200,forestType:"normal",belowSeaLevel:6,brightness:4});
 assert.equal(good.suitable,true);
 assert.deepEqual(good.failures,[]);
 const bad=evaluateHabitat(profile,{temperatureC:10,rainfall:50,forestType:"none",belowSeaLevel:2,brightness:12});
 assert.equal(bad.suitable,false);
 assert.ok(bad.failures.includes("rainfall_low"));
 assert.ok(bad.failures.includes("forest_below_minimum"));
 assert.ok(bad.failures.includes("water_too_shallow"));
 assert.ok(bad.failures.includes("brightness_high"));
});
test("official fauna habitat does not treat missing climate measurements as suitable",()=>{
 const result=evaluateHabitat({minTemperatureC:0,minRainfall:100},{});
 assert.equal(result.suitable,false);
 assert.deepEqual(result.missing,["temperatureC","rainfall"]);
});

test("forest density ordering matches the official TFC ForestType enum",()=>{
 const profile={minForest:"edge",maxForest:"normal"};
 assert.equal(evaluateHabitat(profile,{forestType:"sparse"}).suitable,false);
 assert.equal(evaluateHabitat(profile,{forestType:"edge"}).suitable,true);
 assert.equal(evaluateHabitat(profile,{forestType:"normal"}).suitable,true);
 assert.equal(evaluateHabitat(profile,{forestType:"old_growth"}).suitable,false);
});

test("official fauna spawn evaluator applies chance, placement, depth, climate and brightness",()=>{
 const profile={chance:10,placement:"in_water",distanceBelowSeaLevel:5,minTemperatureC:0,maxTemperatureC:20,minRainfall:100,maxRainfall:400,minForest:"edge",maxForest:"normal",maxBrightness:4};
 const environment={inWater:true,y:50,seaLevel:63,temperatureC:10,rainfall:200,forestType:"normal",brightness:3};
 const good=evaluateFaunaSpawn(profile,environment,()=>0.01);
 assert.equal(good.suitable,true);
 assert.deepEqual(good.failures,[]);
 const bad=evaluateFaunaSpawn(profile,{...environment,y:60,brightness:8},()=>0.5);
 assert.equal(bad.suitable,false);
 assert.ok(bad.failures.includes("chance"));
 assert.ok(bad.failures.includes("too_high_above_depth_limit"));
 assert.ok(bad.failures.includes("brightness_high"));
});
test("official fauna spawn evaluator never accepts missing required environment measurements",()=>{
 const result=evaluateFaunaSpawn({distanceBelowSeaLevel:10,minTemperatureC:0,solidGround:true},{});
 assert.equal(result.suitable,false);
 assert.ok(result.missing.includes("belowSeaLevel"));
 assert.ok(result.missing.includes("temperatureC"));
 assert.ok(result.missing.includes("validSpawnGround"));
});
test("official fauna spawn evaluator validates placement and aquatic fluid requirements",()=>{
 assert.ok(evaluateFaunaSpawn({placement:"in_water"},{inWater:false},()=>0).failures.includes("not_in_water"));
 assert.ok(evaluateFaunaSpawn({placement:"on_ground"},{onGround:false},()=>0).failures.includes("not_on_ground"));
 assert.equal(evaluateFaunaSpawn({placement:"no_restrictions"},{},()=>0).suitable,true);
});

test("newly encountered adult animals start at their configured maturity age",()=>{
 const adult=initializeAnimalLifeStage({species:"cow"},{isBaby:false,adultAgeDays:192});
 assert.equal(adult.ageDays,192);assert.equal(adult.lifeStage,"adult");
});
test("baby animals remain juvenile after vanilla visual growth until TFC maturity age",()=>{
 const baby=initializeAnimalLifeStage({species:"cow"},{isBaby:true,adultAgeDays:192,currentDay:10});
 assert.equal(baby.ageDays,0);assert.equal(baby.lifeStage,"juvenile");assert.equal(baby.lastAgeUpdateAt,10);
 const visuallyAdult=initializeAnimalLifeStage({...baby,ageDays:30},{isBaby:false,adultAgeDays:192,currentDay:40});
 assert.equal(visuallyAdult.ageDays,30);assert.equal(visuallyAdult.lifeStage,"juvenile");
 const mature=initializeAnimalLifeStage({...visuallyAdult,ageDays:192},{isBaby:false,adultAgeDays:192,currentDay:202});
 assert.equal(mature.lifeStage,"adult");
});
test("species without verified maturity ages do not receive fabricated ages",()=>{
 const adult=initializeAnimalLifeStage({species:"wolf"},{isBaby:false,adultAgeDays:null});
 assert.equal(adult.ageDays,0);assert.equal(adult.lifeStage,"adult");
});

test("animal product uses schedule old age only after exceeding the configured limit",()=>{
 const a=recordProduct({species:"cow",lifeStage:"adult",familiarity:1,uses:2},10,{maxUses:2,oldDayDelay:2});
 assert.equal(a.uses,3);
 assert.equal(a.oldDay,12);
 assert.equal(a.lifeStage,"adult");
 assert.equal(canProduce(a,{currentDay:11,maxUses:2}),true);
 const old=initializeAnimalLifeStage(a,{isBaby:false,adultAgeDays:192,maxUses:2,currentDay:13});
 assert.equal(old.lifeStage,"old");
 assert.equal(canProduce(old,{currentDay:13,maxUses:2}),false);
});
test("animal initialization restores old age from the persisted old-day marker",()=>{
 const a=initializeAnimalLifeStage({species:"sheep",ageDays:60,lifeStage:"adult",uses:61,oldDay:100},{isBaby:false,adultAgeDays:56,maxUses:60,currentDay:101});
 assert.equal(a.lifeStage,"old");
});
test("pregnancy state records fertilization",()=>{
 const p={adultAgeDays:10,requiredFamiliarity:0,breedingCooldownDays:0};
 const result=beginPregnancy({species:"deer",sex:"female",lifeStage:"adult",ageDays:20,familiarity:1,lastFedDay:5,lastBreedAt:5},{species:"deer",sex:"male",lifeStage:"adult",ageDays:20,familiarity:1,lastFedDay:5,lastBreedAt:5},{...p,currentDay:5,currentTime:5});
 assert.equal(result.started,true);
 assert.equal(result.animal.fertilized,true);
});

test("TFC animal feeding requires more than 24 hours and preserves fractional fed time",()=>{
 const state={species:"cow",lifeStage:"adult",familiarity:0,lastFedDay:4};
 assert.equal(canFeedAnimal(state,4),false);
 assert.equal(canFeedAnimal(state,5),false);
 assert.equal(canFeedAnimal(state,5.01),true);
 const fed=feedAnimal(state,6,0,{currentDay:5,currentTime:5.5,adultFamiliarityCap:35});
 assert.equal(fed.familiarity,6);
 assert.equal(fed.lastFedDay,5);
 assert.equal(fed.lastFedAt,5.5);
 assert.equal(canFeedAnimal(fed,6.5),false);
 assert.equal(canFeedAnimal(fed,6.51),true);
});
test("adult familiarity is capped at the official 0.35 setting while juveniles can grow beyond it",()=>{
 const adult=feedAnimal({species:"cow",lifeStage:"adult",familiarity:33},6,0,{currentDay:1,adultFamiliarityCap:35});
 assert.equal(adult.familiarity,35);
 const juvenile=feedAnimal({species:"cow",lifeStage:"juvenile",familiarity:33},6,0,{currentDay:1,adultFamiliarityCap:35});
 assert.equal(juvenile.familiarity,39);
});
test("TFC familiarity decays by 2 percentage points per day below 30 after the grace period",()=>{
 const a=advanceAnimalFamiliarityDecay({species:"cow",familiarity:20,lastFamiliarityDecay:1},3.5);
 assert.equal(a.familiarity,18);
 assert.equal(a.lastFamiliarityDecay,2);
 const protectedState=advanceAnimalFamiliarityDecay({species:"cow",familiarity:35,lastFamiliarityDecay:1},3);
 assert.equal(protectedState.familiarity,35);
});

test("fuzzy fauna climate follows official TFC center-weighted probability",()=>{
 const panda={minTemperatureC:18,maxTemperatureC:28,minRainfall:300,maxRainfall:500,minForest:"normal",fuzzy:true,placement:"on_ground"};
 const center=evaluateFaunaSpawn(panda,{onGround:true,temperatureC:23,rainfall:400,forestType:"normal"},()=>0.9);
 assert.equal(center.suitable,true);
 const edge=evaluateFaunaSpawn(panda,{onGround:true,temperatureC:18,rainfall:300,forestType:"normal"},()=>0.1);
 assert.equal(edge.suitable,false);
 assert.ok(edge.failures.includes("fuzzy_climate"));
});

test("TFC animal products require familiarity strictly above the configured threshold",()=>{
 const base={species:"sheep",sex:"female",ageDays:56,health:100,hunger:0,thirst:0,lastProductAt:0,lifeStage:"adult"};
 const rules={requiredFamiliarity:15,cooldownDays:0,currentDay:1,minimumAgeDays:56};
 assert.equal(canProduce({...base,familiarity:15},rules),false);
 assert.equal(canProduce({...base,familiarity:16},rules),true);
});

test("offspring inherit the official TFC familiarity rule and begin as juveniles",()=>{
 const half=createAnimalOffspringState({familiarity:80},"deer","female");
 assert.equal(half.familiarity,40);assert.equal(half.ageDays,0);assert.equal(half.lifeStage,"juvenile");
 const high=createAnimalOffspringState({familiarity:95},"deer","male");
 assert.equal(high.familiarity,85.5);
});
test("offspring familiarity decay clock starts at birth and preserves the TFC grace period",()=>{
 const unspecified=createAnimalOffspringState({familiarity:80},"cow","female");
 assert.equal(unspecified.lastFamiliarityDecay,-1);
 const newborn=createAnimalOffspringState({familiarity:40},"cow","female",12.5);
 assert.equal(newborn.familiarity,20);
 assert.equal(newborn.lastFamiliarityDecay,12.5);
 const atGraceEnd=advanceAnimalFamiliarityDecay(newborn,14.5);
 assert.equal(atGraceEnd.familiarity,20);
 const afterGrace=advanceAnimalFamiliarityDecay(newborn,15);
 assert.equal(afterGrace.familiarity,18);
});
test("animal state persists a partially delivered litter count",()=>{
 const state=createAnimalState({pregnancyDays:210,birthsRemaining:2});
 assert.equal(state.birthsRemaining,2);
});

test("animal needs use loaded time while TFC age can advance by world-calendar elapsed days",()=>{
 const start=createAnimalState({ageDays:4,hunger:20,thirst:20});
 const next=advanceAnimalNeeds(start,0.05,{hungerPerDay:8,thirstPerDay:12,ageElapsedDays:1});
 assert.equal(next.ageDays,5);
 assert.equal(next.hunger,20.4);
 assert.equal(next.thirst,20.6);
});

test("configured animal lifespan causes a persisted old-age death exactly at the limit",()=>{
 const start={species:"deer",ageDays:9.5,lifespanDays:10,health:100,hunger:0,thirst:0,lifeStage:"adult"};
 const alive=advanceAnimalNeeds(start,0.25,{hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0});
 assert.equal(alive.isAlive,true);
 assert.equal(alive.ageDays,9.75);
 const dead=advanceAnimalNeeds(alive,0.25,{hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0});
 assert.equal(dead.isAlive,false);
 assert.equal(dead.deathReason,"old_age");
 assert.equal(dead.lifeStage,"dead");
 assert.equal(dead.health,0);
});
test("dead animals remain dead and cannot breed or produce",()=>{
 const dead={species:"cow",sex:"female",ageDays:200,lifeStage:"dead",isAlive:false,deathReason:"old_age",health:0,familiarity:40,lastFedDay:10,lastBreedAt:0};
 const male={...dead,sex:"male"};
 assert.equal(canBreed(dead,male,{adultAgeDays:100,requiredFamiliarity:20,currentDay:10,currentTime:10}),false);
 assert.equal(canProduce(dead,{currentDay:10,requiredFamiliarity:10}),false);
 const unchanged=advanceAnimalNeeds(dead,10);
 assert.equal(unchanged.isAlive,false);
 assert.equal(unchanged.deathReason,"old_age");
 assert.equal(unchanged.ageDays,dead.ageDays,"dead animal age must not continue advancing");
});
test("animals without a verified lifespan do not receive a fabricated death age",()=>{
 const animal=advanceAnimalNeeds({species:"wolf",ageDays:1000,health:100},10,{hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0});
 assert.equal(animal.isAlive,true);
 assert.equal(animal.lifespanDays,null);
});

test("official TFC 3.2.26 fauna database contains 63 unique species with supported placement rules",()=>{
 const entries=Object.entries(OFFICIAL_FAUNA_PROFILES);
 assert.equal(entries.length,63);
 assert.equal(new Set(entries.map(([id])=>id)).size,63);
 for(const [id,profile] of entries){
  assert.equal(profile.id,id);
  assert.ok(["on_ground","in_water","no_restrictions"].includes(profile.placement),id+" placement");
 }
});
test("all 63 official fauna profiles can be evaluated with a complete matching habitat sample",()=>{
 const forestRank={none:0,sparse:1,edge:2,normal:3,old_growth:4};
 for(const [id,p] of Object.entries(OFFICIAL_FAUNA_PROFILES)){
  let forest="normal";
  if(p.minForest&&p.maxForest){
   const candidates=Object.keys(forestRank).filter(v=>forestRank[v]>=forestRank[p.minForest]&&forestRank[v]<=forestRank[p.maxForest]);
   forest=candidates[0]??p.minForest;
  }else if(p.minForest)forest=p.minForest;
  else if(p.maxForest)forest=p.maxForest;
  const temperature=p.minTemperatureC!=null&&p.maxTemperatureC!=null?(p.minTemperatureC+p.maxTemperatureC)/2:p.minTemperatureC??p.maxTemperatureC??10;
  const rainfall=p.minRainfall!=null&&p.maxRainfall!=null?(p.minRainfall+p.maxRainfall)/2:p.minRainfall??p.maxRainfall??200;
  const environment={temperatureC:temperature,rainfall,belowSeaLevel:(p.belowSeaLevel??0)+1,brightness:p.maxBrightness??0,forestType:forest,waterType:p.waterType??"freshwater",terrain:"plains",inWater:p.placement==="in_water",onGround:p.placement==="on_ground",validSpawnGround:true,y:40,seaLevel:63};
  let rollIndex=0;const rolls=[0,0.99,0.99];const result=evaluateFaunaSpawn(p,environment,()=>rolls[Math.min(rollIndex++,rolls.length-1)]);
  assert.equal(result.suitable,true,id+": "+JSON.stringify(result));
 }
});


test("egg laying requires a mature adult female with familiarity and respects cooldown",()=>{
 const hen={species:"chicken",sex:"female",lifeStage:"adult",ageDays:24,familiarity:20,health:90,hunger:20,thirst:20,lastFedDay:11,lastEggAt:10};
 const rules={currentDay:11,cooldownDays:1,minimumAgeDays:24,minimumFamiliarity:15,minimumHealth:30,maximumHunger:70,maximumThirst:70,maxUses:100};
 assert.equal(canLayEgg(hen,rules),true);
 assert.equal(canLayEgg({...hen,sex:"male"},rules),false);
 assert.equal(canLayEgg({...hen,lifeStage:"juvenile"},rules),false);
 assert.equal(canLayEgg({...hen,health:20},rules),false);
 assert.equal(canLayEgg({...hen,hunger:80},rules),false);
 assert.equal(canLayEgg({...hen,lastEggAt:10.5},rules),false);
 assert.equal(canLayEgg({...hen,familiarity:15},rules),false);
 assert.equal(canLayEgg({...hen,uses:100},rules),true);
 assert.equal(canLayEgg({...hen,lastFedDay:10},rules),true);
});

test("recording an egg laid preserves the last laying day",()=>{
 const hen=recordEggLaid({species:"chicken",sex:"female",lastEggAt:4},7.25);
 assert.equal(hen.lastEggAt,7.25);
 assert.equal(hen.uses,1);
 assert.equal(recordEggLaid(hen,"invalid").lastEggAt,7.25);
});


test("offspring count supports fixed litters and bounded randomized litters",()=>{
 assert.equal(getOffspringCount({childCount:2},()=>0.5),2);
 assert.equal(getOffspringCount({childCountMin:1,childCountMax:10,childCount:6},()=>0),1);
 assert.equal(getOffspringCount({childCountMin:1,childCountMax:10,childCount:6},()=>0.999),10);
 assert.throws(()=>getOffspringCount({childCountMin:1,childCountMax:10},()=>1),RangeError);
});

test("horse and donkey can produce a persisted mule offspring while other cross-species pairs remain incompatible",()=>{
 const mare={species:"horse",sex:"female",lifeStage:"adult",ageDays:80,familiarity:40,health:100,hunger:10,thirst:10,lastFedDay:5,lastBreedAt:0};
 const jack={species:"donkey",sex:"male",lifeStage:"adult",ageDays:80,familiarity:40,health:100,hunger:10,thirst:10,lastFedDay:5,lastBreedAt:0};
 const profile={adultAgeDays:80,requiredFamiliarity:30,currentDay:5,currentTime:5,compatibleSpeciesPairs:[["horse","donkey"]],offspringSpecies:"mule",offspringEntityType:"minecraft:mule"};
 assert.equal(canBreed(mare,jack),false);
 assert.equal(canBreed(mare,jack,profile),true);
 const pregnancy=beginPregnancy(mare,jack,profile);
 assert.equal(pregnancy.started,true);
 assert.equal(pregnancy.animal.pregnancyOffspringSpecies,"mule");
 assert.equal(pregnancy.animal.pregnancyOffspringEntityType,"minecraft:mule");
 const advanced=advancePregnancy(pregnancy.animal,19,19);
 assert.equal(advanced.birthReady,true);
 assert.equal(advanced.animal.pregnancyOffspringSpecies,"mule");
 assert.equal(advanced.animal.pregnancyOffspringEntityType,"minecraft:mule");
});


import { FAUNA_ECOLOGY, getFaunaPrey, getFaunaPredators, isFaunaPredatorOf, isFaunaThreatenedBy } from "../packs/behavior_pack/scripts/core/fauna-ecology-service.mjs";
test("fauna ecology defines explicit predator and prey links without making every carnivore omnipotent",()=>{
 assert.ok(getFaunaPrey("lion").includes("gazelle"));
 assert.ok(getFaunaPrey("lion").includes("wildebeest"));
 assert.equal(isFaunaPredatorOf("lion","rabbit"),false);
 assert.equal(isFaunaPredatorOf("fox","rabbit"),true);
 assert.equal(isFaunaThreatenedBy("deer","wolf"),true);
 assert.ok(getFaunaPredators("rabbit").includes("fox"));
 assert.ok(Object.keys(FAUNA_ECOLOGY).length>=10);
});

test("verified TFC 1.21 livestock lifecycle values stay centralized and exact",()=>{
 assert.deepEqual(OFFICIAL_LIVESTOCK_LIFECYCLE.cow,{adultAgeDays:192,maxUses:128,gestationDays:58,childCount:2,productCooldownDays:1});
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.alpaca.adultAgeDays,98);
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.musk_ox.gestationDays,64);
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.chicken.eggLayCooldownDays,30/24);
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.duck.hatchDays,8);
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.quail.eggLayCooldownDays,28/24);
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.rabbit.adultAgeDays,30);
 assert.deepEqual([OFFICIAL_LIVESTOCK_LIFECYCLE.pig.childCountMin,OFFICIAL_LIVESTOCK_LIFECYCLE.pig.childCountMax],[1,10]);
});

test("all ecology prey references resolve to the pinned 78-species TFC roster",()=>{
 const spawnProfiles=JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)),"../packs/behavior_pack/data/official-fauna-spawn-profiles.json"),"utf8"));
 const supported=new Set(spawnProfiles.species.map(profile=>profile.id));
 for(const [predator,profile] of Object.entries(FAUNA_ECOLOGY)){
  for(const prey of profile.prey)assert.ok(supported.has(prey),predator+" references missing prey "+prey);
 }
});

test("official fauna belowSeaLevel requirements reject shallow water and accept sufficient depth",()=>{
 const profile={belowSeaLevel:5,placement:"in_water"};
 const shallow=evaluateFaunaSpawn(profile,{inWater:true,belowSeaLevel:4,temperatureC:10,rainfall:200},()=>0);
 assert.equal(shallow.suitable,false);
 assert.ok(shallow.failures.includes("too_shallow_below_sea_level"));
 const deep=evaluateFaunaSpawn(profile,{inWater:true,belowSeaLevel:5,temperatureC:10,rainfall:200},()=>0);
 assert.equal(deep.suitable,true);
 const missing=evaluateFaunaSpawn(profile,{inWater:true,temperatureC:10,rainfall:200},()=>0);
 assert.ok(missing.missing.includes("belowSeaLevel"));
});
test("legacy distanceBelowSeaLevel profiles remain backward compatible",()=>{
 const result=evaluateFaunaSpawn({distanceBelowSeaLevel:5,placement:"in_water"},{inWater:true,y:60,seaLevel:63,temperatureC:10,rainfall:200},()=>0);
 assert.ok(result.failures.includes("too_high_above_depth_limit"));
});

test("milk and wool production remain available during the scheduled old-age grace period",()=>{
 const rules={requiredFamiliarity:0,cooldownDays:0,currentDay:12,minimumAgeDays:1,maxUses:3};
 const scheduled={species:"cow",lifeStage:"adult",ageDays:200,health:100,hunger:0,thirst:0,familiarity:50,uses:3,oldDay:14,lastProductAt:12};
 assert.equal(canProduce(scheduled,rules),true);
 assert.equal(canProduce({...scheduled,currentDay:14}, {...rules,currentDay:14}),true);
 assert.equal(canProduce({...scheduled,lifeStage:"old"},rules),false);
 assert.equal(canProduce({...scheduled,oldDay:11},rules),false);
});

test("animal production remains available at the use threshold and stops after exceeding it",()=>{
 const rules={requiredFamiliarity:0,cooldownDays:0,currentDay:20,minimumAgeDays:1,maxUses:3};
 const eligible={species:"cow",lifeStage:"adult",ageDays:200,health:100,hunger:0,thirst:0,familiarity:50,uses:2,lastProductAt:20};
 assert.equal(canProduce(eligible,rules),true);
 assert.equal(canProduce({...eligible,uses:3},rules),true);
 assert.equal(canProduce({...eligible,uses:4},rules),false);
});

test("TFC 1.21.x livestock defaults match the NeoForge reference audit",()=>{
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.rabbit.adultAgeDays,30);
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.cow.adultAgeDays,192);
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.cow.gestationDays,58);
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.goat.productCooldownDays,3);
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.chicken.eggLayCooldownDays,30/24);
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.dromedary_camel.gestationDays,19);
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.bactrian_camel.productCooldownDays,7);
});

test("livestock enters the old-age schedule only after exceeding the configured use limit",()=>{
 const animal={species:"sheep",lifeStage:"adult",uses:2};
 const result=recordProduct(animal,12,{maxUses:2,oldDayDelay:3});
 assert.equal(result.uses,3);
 assert.equal(result.oldDay,15);
});


test("egg laying applies the same lifetime-use and old-age grace period as milk and wool",()=>{
 const female={species:"chicken",sex:"female",lifeStage:"adult",ageDays:24,familiarity:30,health:100,hunger:0,thirst:0,lastFedDay:10,lastEggAt:8,uses:2};
 assert.equal(canLayEgg(female,{currentDay:10,cooldownDays:1,minimumAgeDays:24,maxUses:2}),true);
 const used=recordEggLaid(female,10,{maxUses:2,oldDayDelay:3});
 assert.equal(used.uses,3);
 assert.equal(used.oldDay,13);
 assert.equal(canLayEgg({...used,lastFedDay:12},{currentDay:12,cooldownDays:1,minimumAgeDays:24,maxUses:2}),true);
 assert.equal(canLayEgg({...used,lastFedDay:14},{currentDay:14,cooldownDays:1,minimumAgeDays:24,maxUses:2}),false);
});

test("predator-prey runtime uses per-animal throttling and bounded local searches",()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 const start=runtime.indexOf("function runFaunaPredatorPreyInteraction(");
 const end=runtime.indexOf("function animalTick(",start);
 assert.ok(start>=0&&end>start,"predator-prey interaction function must exist");
 const section=runtime.slice(start,end);
 assert.match(section,/now-lastAction<100/,"each animal must be throttled");
 assert.match(section,/getEntities\(\{location:entity\.location,maxDistance:5\}\)/,"one local search must cover both directions");
 assert.match(section,/getNearestFaunaCandidate\(entity,bySpecies\.get\(prey\)\?\?\[\],1\.8\)/,"predation must stay close-range");
 assert.match(section,/getNearestFaunaCandidate\(entity,bySpecies\.get\(predator\)\?\?\[\],5\)/,"flee response must stay local");
 assert.equal((section.match(/dimension\.getEntities\(/g)??[]).length,1,"only one entity query is allowed");
 assert.match(section,/getFaunaPrey\(species\)/);
 assert.match(section,/getFaunaPredators\(species\)/);
});

test("male breeding increments the shared livestock use counter by five as in Java TFC",()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 const start=runtime.indexOf("if(profile.customBreeding&&state.sex===\"female\"");
 const end=runtime.indexOf("\n if(!saveAnimal(entity,state))",start);
 assert.ok(start>=0&&end>start,"custom breeding block must exist");
 const section=runtime.slice(start,end);
 assert.match(section,/recordBreedingUse\(\{\.\.\.other,lastBreedAt:breedingTime\},breedingTime/);
 assert.match(section,/recordBreedingUse\(\{\.\.\.other,lastBreedAt:breedingTime\},breedingTime/);
 assert.match(section,/recordBreedingUse\(\{\.\.\.other,lastBreedAt:breedingTime\},breedingTime/,"male breeding must add five uses through the shared service");
 assert.match(section,/useCost:5/,"male breeding must add five uses");
 assert.doesNotMatch(section,/recordBreedingUse\(started\.animal/,"pregnant female must not gain breeding uses");
});


test("Java 1.21 TFC camel cat and dog lifecycle profiles are connected to Bedrock runtime",()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 const profiles=runtime.slice(runtime.indexOf("const ANIMAL_PROFILES="),runtime.indexOf("\n};",runtime.indexOf("const ANIMAL_PROFILES=")));
 for(const id of ["tfc:dromedary_camel","tfc:bactrian_camel","tfc:cat","tfc:dog"]){
  assert.ok(profiles.includes('"'+id+'":'),id+" runtime profile must exist");
 }
 assert.match(profiles,/"tfc:dromedary_camel":\{[^}]*"adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.dromedary_camel\.adultAgeDays/);
 assert.match(profiles,/"tfc:bactrian_camel":\{[^}]*"adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.bactrian_camel\.adultAgeDays/);
 assert.match(profiles,/"tfc:cat":\{[^}]*"gestationDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.cat\.gestationDays,"childCount":OFFICIAL_LIVESTOCK_LIFECYCLE\.cat\.childCount,"maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE\.cat\.maxUses/);
 assert.match(profiles,/"tfc:dog":\{[^}]*"gestationDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.dog\.gestationDays,"childCount":OFFICIAL_LIVESTOCK_LIFECYCLE\.dog\.childCount,"maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE\.dog\.maxUses/);
 for(const id of ["tfc:dromedary_camel","tfc:bactrian_camel","tfc:cat","tfc:dog"]){
  const i=profiles.indexOf('"'+id+'":');
  const end=profiles.indexOf("\n",i);
  const entry=profiles.slice(i,end<0?profiles.length:end);
  assert.match(entry,/"customBreeding":true/);
  assert.match(entry,/"feedItems":\[/);
 }
});


test("camel cat and dog lifecycle values are centralized and Bactrian camel is wool-producing",()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const lifecycle=readFileSync(join(root,"packs/behavior_pack/scripts/core/fauna-profiles.mjs"),"utf8");
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 for(const id of ["dromedary_camel","bactrian_camel","cat","dog"])assert.ok(lifecycle.includes(id+": Object.freeze("),id+" lifecycle defaults missing");
 for(const id of ["dromedary_camel","bactrian_camel","cat","dog"])assert.ok(runtime.includes("OFFICIAL_LIVESTOCK_LIFECYCLE."+id+".adultAgeDays"),id+" adult age must use official defaults");
 const bactrian=runtime.slice(runtime.indexOf('"tfc:bactrian_camel":'),runtime.indexOf("\n",runtime.indexOf('"tfc:bactrian_camel":')));
 assert.match(bactrian,/"wooly":true/);
 assert.match(bactrian,/"productCooldownDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.bactrian_camel\.productCooldownDays/);
});


test("TFC 1.21.x camel cat and dog defaults match ServerConfig",()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const lifecycle=readFileSync(join(root,"packs/behavior_pack/scripts/core/fauna-profiles.mjs"),"utf8");
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.ok(lifecycle.includes("dromedary_camel: Object.freeze({ adultAgeDays: 80, maxUses: 60, gestationDays: 19, childCount: 1 })"));
 assert.ok(lifecycle.includes("bactrian_camel: Object.freeze({ adultAgeDays: 80, maxUses: 80, gestationDays: 24, childCount: 1, productCooldownDays: 7 })"));
 assert.ok(lifecycle.includes("cat: Object.freeze({ adultAgeDays: 50, maxUses: 60, gestationDays: 19, childCount: 6 })"));
 assert.ok(lifecycle.includes("dog: Object.freeze({ adultAgeDays: 50, maxUses: 60, gestationDays: 19, childCount: 2 })"));
 const dogStart=runtime.indexOf('"tfc:dog":');
 const dogEnd=runtime.indexOf("\n",dogStart);
 const dog=runtime.slice(dogStart,dogEnd<0?runtime.length:dogEnd);
 assert.match(dog,/"tfc:spoiled_food"/);
 assert.match(runtime,/if\(state\.lifeStage==="juvenile"&&profile\.adultAgeDays!=null&&state\.ageDays>=profile\.adultAgeDays\)/,"juvenile growth must use each species maturity profile");
 assert.doesNotMatch(runtime,/if\(\["tfc:deer"/,"growth must not depend on a manually maintained entity allowlist");
 const profileStart=runtime.indexOf("const ANIMAL_PROFILES=");
 const profileEnd=runtime.indexOf("\n};",profileStart);
 const profiles=runtime.slice(profileStart,profileEnd);
 for(const id of ["dromedary_camel","bactrian_camel","cat","dog"])assert.ok(profiles.includes("OFFICIAL_LIVESTOCK_LIFECYCLE."+id+".adultAgeDays"),id+" maturity must be connected");
});


test("official ignoreRivers habitat bounds use rainfall instead of groundwater",()=>{
 const profile={minGroundwater:250,maxGroundwater:500,ignoreRivers:true};
 assert.deepEqual(evaluateHabitat(profile,{rainfall:300}).failures,[]);
 assert.deepEqual(evaluateHabitat(profile,{rainfall:200,groundwater:400}).failures,["rainfall_low"]);
 assert.deepEqual(evaluateHabitat(profile,{rainfall:550,groundwater:300}).failures,["rainfall_high"]);
 assert.deepEqual(evaluateHabitat(profile,{groundwater:400}).missing,["rainfall"]);
});

test("official numeric forest density constraints are evaluated against forest ranks",()=>{
 assert.equal(evaluateHabitat({minForestDensity:2},{forestType:"edge"}).suitable,true);
 assert.deepEqual(evaluateHabitat({minForestDensity:2},{forestType:"sparse"}).failures,["forest_below_minimum"]);
 assert.equal(evaluateHabitat({maxForestDensity:2},{forestType:"edge"}).suitable,true);
 assert.deepEqual(evaluateHabitat({maxForestDensity:2},{forestType:"normal"}).failures,["forest_above_maximum"]);
});

test("TFC groundwater habitat bounds are checked independently from rainfall",()=>{
 assert.deepEqual(evaluateHabitat({maxGroundwater:100},{groundwater:125}).failures,["groundwater_high"]);
 assert.deepEqual(evaluateHabitat({minGroundwater:50},{groundwater:25}).failures,["groundwater_low"]);
 assert.deepEqual(evaluateHabitat({maxGroundwater:100},{rainfall:25}).missing,["groundwater"]);
});


test("camel spawn habitat uses official groundwater and temperature constraints",()=>{
 const dromedary=OFFICIAL_FAUNA_HABITAT_EXTENSIONS.dromedary_camel;
 const bactrian=OFFICIAL_FAUNA_HABITAT_EXTENSIONS.bactrian_camel;
 assert.deepEqual(evaluateHabitat(dromedary,{groundwater:80,temperatureC:-4}).failures,[]);
 assert.deepEqual(evaluateHabitat(dromedary,{groundwater:120,temperatureC:-4}).failures,["groundwater_high"]);
 assert.deepEqual(evaluateHabitat(dromedary,{groundwater:80,temperatureC:-6}).failures,["temperature_low"]);
 assert.deepEqual(evaluateHabitat(bactrian,{groundwater:80,temperatureC:-6}).failures,[]);
 assert.deepEqual(evaluateHabitat(bactrian,{groundwater:80,temperatureC:0}).failures,["temperature_high"]);
});

test("breeding uses do not start a product cooldown before the first actual product",()=>{
 const animal={species:"cow",sex:"female",lifeStage:"adult",ageDays:200,familiarity:50,uses:5,lastProductAt:0};
 assert.equal(canProduce(animal,{currentDay:0,cooldownDays:1,requiredFamiliarity:15}),true);
 const first=recordProduct(animal,0);
 assert.equal(first.hasProduced,true);
 assert.equal(canProduce(first,{currentDay:0,cooldownDays:1,requiredFamiliarity:15}),false);
 assert.equal(canProduce(first,{currentDay:1,cooldownDays:1,requiredFamiliarity:15}),true);
});
test("legacy animals with a positive last product day retain their cooldown",()=>{
 const legacy={species:"cow",lifeStage:"adult",ageDays:200,familiarity:50,lastProductAt:10};
 assert.equal(canProduce(legacy,{currentDay:10,cooldownDays:2}),false);
 assert.equal(canProduce(legacy,{currentDay:12,cooldownDays:2}),true);
});

test("health loss integrates only the time spent above the needs stress threshold",()=>{
 const animal=advanceAnimalNeeds({species:"deer",hunger:0,thirst:0,health:100},10,{hungerPerDay:8,thirstPerDay:0,healthLossPerDay:2});
 assert.equal(animal.hunger,80);
 assert.equal(animal.health,99.9375);
});
test("needs stress integration handles already-critical and capped needs",()=>{
 const animal=advanceAnimalNeeds({species:"deer",hunger:100,thirst:100,health:100},2,{hungerPerDay:8,thirstPerDay:12,healthLossPerDay:2});
 assert.equal(animal.health,96);
});

test("animal lifecycle state survives JSON save/load normalization without losing pregnancy, production, needs or terminal death",()=>{
 const source=createAnimalState({species:"cow",sex:"female",ageDays:191.5,familiarity:42,pregnancyDays:12.5,pregnancyOffspringSpecies:"cow",pregnancyOffspringEntityType:"tfc:cow",health:63,hunger:71,thirst:54,lastProductAt:18,hasProduced:true,lastEggAt:-1,lastBreedAt:12,lifeStage:"adult",uses:17,fertilized:true,lastFedDay:20,lastFedAt:20.25,lastFamiliarityDecay:19,oldDay:250,birthsRemaining:2,birthsTotal:2,lastAgeUpdateAt:20.5,lifespanDays:900,isAlive:true});
 const restored=createAnimalState(JSON.parse(JSON.stringify(source)));
 for(const key of ["species","sex","ageDays","familiarity","pregnancyDays","pregnancyOffspringSpecies","pregnancyOffspringEntityType","health","hunger","thirst","lastProductAt","hasProduced","lastBreedAt","lifeStage","uses","fertilized","lastFedDay","lastFedAt","oldDay","birthsRemaining","birthsTotal","lastAgeUpdateAt","lifespanDays","isAlive"])assert.equal(restored[key],source[key],key+" must survive save/load");
 const dead=createAnimalState(JSON.parse(JSON.stringify({...source,isAlive:false,health:0,lifeStage:"dead",deathReason:"needs_depletion"})));
 assert.equal(dead.isAlive,false);
 assert.equal(dead.health,0);
 assert.equal(dead.lifeStage,"dead");
 assert.equal(dead.deathReason,"needs_depletion");
});

test("terminally dead animals cannot recover health, consume care, or have needs rewritten",()=>{
 const dead={species:"cow",sex:"female",ageDays:200,lifeStage:"dead",isAlive:false,deathReason:"needs_depletion",health:0,hunger:100,thirst:100,familiarity:20,lastFedDay:10,lastFedAt:10};
 for(const result of [
  feedAnimal(dead,20,50,{currentDay:20,currentTime:20}),
  waterAnimal(dead,50),
  grazeAnimal(dead,{hungerReduction:50,thirstReduction:50,currentTime:20}),
  syncAnimalHealth(dead,10,10)
 ]){
  assert.equal(result.isAlive,false);
  assert.equal(result.deathReason,"needs_depletion");
  assert.equal(result.health,0);
  assert.equal(result.hunger,100);
  assert.equal(result.thirst,100);
  assert.equal(result.lastFedAt,10);
 }
});

test("life-stage initialization never overwrites a terminal death with old age",()=>{
 const dead=initializeAnimalLifeStage({species:"cow",ageDays:950,lifeStage:"dead",isAlive:false,health:0,deathReason:"needs_depletion",oldDay:200},{adultAgeDays:30,currentDay:1000});
 assert.equal(dead.isAlive,false);
 assert.equal(dead.health,0);
 assert.equal(dead.lifeStage,"dead");
 assert.equal(dead.deathReason,"needs_depletion");
});
test("lifespan death remains terminal and records the old-age cause",()=>{
 const aged=advanceAnimalNeeds({species:"cow",ageDays:99,lifespanDays:100,isAlive:true,health:80,hunger:0,thirst:0},1,{hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0});
 assert.equal(aged.isAlive,false);
 assert.equal(aged.health,0);
 assert.equal(aged.lifeStage,"dead");
 assert.equal(aged.deathReason,"old_age");
 const normalized=initializeAnimalLifeStage(aged,{adultAgeDays:30,currentDay:1000});
 assert.equal(normalized.isAlive,false);
 assert.equal(normalized.lifeStage,"dead");
 assert.equal(normalized.deathReason,"old_age");
});

test("egg laying requires a mature living adult female above the familiarity threshold",()=>{
 const base={species:"chicken",sex:"female",ageDays:20,lifeStage:"adult",isAlive:true,health:100,hunger:0,thirst:0,familiarity:16,lastEggAt:-1,uses:0};
 const rules={currentDay:10,minimumAgeDays:20,minimumFamiliarity:15,cooldownDays:1};
 assert.equal(canLayEgg(base,rules),true);
 assert.equal(canLayEgg({...base,familiarity:15},rules),false);
 assert.equal(canLayEgg({...base,sex:"male"},rules),false);
 assert.equal(canLayEgg({...base,lifeStage:"juvenile"},rules),false);
 assert.equal(canLayEgg({...base,isAlive:false},rules),false);
});
test("egg laying cooldown rejects same-day and future-dated egg records",()=>{
 const base={species:"chicken",sex:"female",ageDays:20,lifeStage:"adult",health:100,hunger:0,thirst:0,familiarity:16,uses:0};
 const rules={currentDay:10,minimumAgeDays:20,minimumFamiliarity:15,cooldownDays:1};
 assert.equal(canLayEgg({...base,lastEggAt:9},rules),true);
 assert.equal(canLayEgg({...base,lastEggAt:9.5},rules),false);
 assert.equal(canLayEgg({...base,lastEggAt:10},rules),false);
 assert.equal(canLayEgg({...base,lastEggAt:11},rules),false);
});
test("recording an egg updates the lay timestamp and production-use count",()=>{
 const before={species:"chicken",sex:"female",uses:4,lastEggAt:8};
 const after=recordEggLaid(before,10,{maxUses:5,oldDayDelay:2});
 assert.equal(after.lastEggAt,10);
 assert.equal(after.uses,5);
 assert.equal(after.oldDay,-1);
 const overLimit=recordEggLaid(after,11,{maxUses:5,oldDayDelay:2});
 assert.equal(overLimit.uses,6);
 assert.equal(overLimit.oldDay,13);
});
