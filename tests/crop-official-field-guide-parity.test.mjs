import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const crops=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/crops.json"),"utf8"));

// Values transcribed from the official 1.21.x TFC Field Guide crop entries.
// Nutrient tuples are [nitrogen, phosphorus, potassium]; positive effects replenish soil.
const expected={
 wheat:[-7,22,15,85,"cereal",[100,0,0],[-1,.3,.3]],
 maize:[-7,27,50,100,"cereal",[90,0,0],[-.9,.25,.25],"twoBlock"],
 potato:[-7,22,35,90,"vegetable",[40,20,60],[-.4,-.2,-.6]],
 barley:[-7,23,10,70,"cereal",[75,0,0],[-.75,.2,.2]],
 oat:[-7,22,25,85,"cereal",[100,0,0],[-1,.4,.3]],
 rye:[-7,18,15,80,"cereal",[100,0,0],[-1,.2,.4]],
 beet:[-10,27,10,70,"vegetable",[40,30,50],[-.4,-.3,-.5]],
 cabbage:[-10,27,10,65,"vegetable",[50,20,40],[-.5,-.2,-.4]],
 carrot:[-10,27,15,85,"vegetable",[50,30,40],[-.5,-.3,-.4]],
 garlic:[-3,22,10,70,"vegetable",[40,20,50],[-.4,-.2,-.5]],
 onion:[-5,26,15,85,"vegetable",[40,40,40],[-.4,-.4,-.4]],
 squash:[-7,25,15,85,"vegetable",[25,45,50],[-.25,-.45,-.5]],
 lentils:[-5,25,15,50,"legume",[0,20,20],[.8,-.2,-.2]],
 soybean:[-7,22,25,90,"legume",[0,60,30],[.8,-.6,-.3]],
 peanuts:[11,31,20,80,"legume",[0,50,50],[.9,-.5,-.5]],
 rice:[8,31,35,100,"cereal",[40,30,30],[-.4,-.3,-.3],"requiresWater"],
 cassava:[10,31,45,100,"legume",[0,40,20],[.5,-.4,-.2]],
 green_beans:[-2,25,25,90,"legume",[0,50,40],[.8,-.5,-.4],"requiresStick"],
 pumpkin:[-7,27,20,85,"spreading_vegetable",[40,30,60],[-.4,-.3,-.6],"spreading"],
 melon:[5,31,35,100,"spreading_vegetable",[30,40,65],[-.3,-.4,-.65],"spreading"],
 tomato:[2,31,20,85,"vegetable",[40,50,60],[-.4,-.5,-.6],"requiresStick"],
 red_bell_pepper:[11,31,30,95,"pickable_vegetable",[30,40,50],[-.3,-.4,-.5],"pickable"],
 yellow_bell_pepper:[11,31,30,95,"pickable_vegetable",[30,40,50],[-.3,-.4,-.5],"pickable"],
 alfalfa:[-32,8,40,100,"cover",[0,0,0],[.24,.15,.18]],
 canola:[-30,6,20,75,"cover",[0,0,0],[.09,.18,.3]],
 radish:[-28,10,30,90,"cover",[0,0,0],[.15,.3,.18]],
 sugarcane:[16,31,25,100,"misc",[50,50,50],[-.5,-.5,-.5],"twoBlock"],
 jute:[2,25,15,90,"misc",[60,40,0],[-.6,-.4,.4],"twoBlock"],
 papyrus:[11,31,50,100,"misc",[60,0,40],[-.6,.4,-.4],"twoBlock"]
};

const growthStageReference={
 wheat:8,maize:6,potato:7,barley:8,oat:8,rye:8,beet:6,cabbage:6,carrot:5,garlic:5,onion:7,squash:8,
 lentils:6,soybean:7,peanuts:6,rice:8,cassava:6,green_beans:8,pumpkin:8,melon:8,tomato:8,red_bell_pepper:7,
 yellow_bell_pepper:7,alfalfa:6,canola:6,radish:6,sugarcane:8,jute:6,papyrus:6
};
const doubleCropBottomStages={maize:3,green_beans:4,tomato:4,sugarcane:4,jute:3,papyrus:3};

test("tomato is a pickable climbing crop and peppers have an early fruit stage",()=>{
 assert.equal(crops.tomato.pickable,true);
 assert.equal(crops.tomato.requiresStick,true);
 assert.equal(crops.tomato.bottomStages,4);
 assert.equal(crops.red_bell_pepper.firstHarvestAge,5);
 assert.equal(crops.yellow_bell_pepper.firstHarvestAge,5);
});

test("all crop stage counts match the official TFC 1.21 Crop definitions",()=>{
 assert.deepEqual(Object.keys(crops).sort(),Object.keys(growthStageReference).sort());
 for(const [id,stages] of Object.entries(growthStageReference)){
  assert.equal(crops[id].growthStages,stages,id+" total growth stages");
  if(doubleCropBottomStages[id]!==undefined){
   assert.equal(crops[id].bottomStages,doubleCropBottomStages[id],id+" lower-block growth stages");
  }else{
   assert.equal(crops[id].bottomStages,undefined,id+" is not a double crop");
  }
 }
});

test("all 29 crop climate and nutrient profiles match the official 1.21 Field Guide",()=>{
 assert.deepEqual(Object.keys(crops).sort(),Object.keys(expected).sort());
 for(const [id,row] of Object.entries(expected)){
  const [minT,maxT,minH,maxH,category,demand,effects,flag]=row;
  const profile=crops[id];
  assert.deepEqual([profile.minTemperatureC,profile.maxTemperatureC,profile.minHydration,profile.maxHydration],[minT,maxT,minH,maxH],id+" climate");
  assert.equal(profile.category,category,id+" category");
  assert.deepEqual(["nitrogen","phosphorus","potassium"].map(n=>profile.nutrientDemand[n]??0),demand,id+" nutrient demand");
  assert.deepEqual(["nitrogen","phosphorus","potassium"].map(n=>profile.nutrientEffects[n]??0),effects,id+" nutrient effects");
  if(flag==="twoBlock") assert.equal(profile.twoBlock,true,id+" two-block height");
  if(flag==="requiresWater") assert.equal(profile.requiresWater,true,id+" water requirement");
  if(flag==="requiresStick") assert.equal(profile.supportRequired,true,id+" support requirement");
  if(flag==="spreading") assert.equal(profile.spreading,true,id+" spreading behavior");
  if(flag==="pickable") assert.equal(profile.pickable,true,id+" pickable behavior");
 }
});
