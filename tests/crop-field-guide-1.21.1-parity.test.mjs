import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

// TFC Field Guide 1.21.x, Food and Agriculture > Crops.
// Nutrient effects are stored as soil deltas: negative consumes, positive replenishes.
const reference = {
  wheat: [-7,22,15,85,-1,.3,.3],
  maize: [-7,27,50,100,-.9,.25,.25],
  potato: [-7,22,35,90,-.4,-.2,-.6],
  barley: [-7,23,10,70,-.75,.2,.2],
  oat: [-7,22,25,85,-1,.4,.3],
  rye: [-7,18,15,80,-1,.2,.4],
  beet: [-10,27,10,70,-.4,-.3,-.5],
  cabbage: [-10,27,10,65,-.5,-.2,-.4],
  carrot: [-10,27,15,85,-.5,-.3,-.4],
  garlic: [-3,22,10,70,-.4,-.2,-.5],
  onion: [-5,26,15,85,-.4,-.4,-.4],
  squash: [-7,25,15,85,-.25,-.45,-.5],
  lentils: [-5,25,15,50,.8,-.2,-.2],
  soybean: [-7,22,25,90,.8,-.6,-.3],
  peanuts: [11,31,20,80,.9,-.5,-.5],
  rice: [8,31,35,100,-.4,-.3,-.3],
  cassava: [10,31,45,100,.5,-.4,-.2],
  green_beans: [-2,25,25,90,.8,-.5,-.4],
  pumpkin: [-7,27,20,85,-.4,-.3,-.6],
  melon: [5,31,35,100,-.3,-.4,-.65],
  tomato: [2,31,20,85,-.4,-.5,-.6],
  red_bell_pepper: [11,31,30,95,-.3,-.4,-.5],
  yellow_bell_pepper: [11,31,30,95,-.3,-.4,-.5],
  alfalfa: [-32,8,40,100,.24,.15,.18],
  canola: [-30,6,20,75,.09,.18,.3],
  radish: [-28,10,30,90,.15,.3,.18],
  sugarcane: [16,31,25,100,-.5,-.5,-.5],
  jute: [2,25,15,90,-.6,-.4,.4],
  papyrus: [11,31,50,100,-.6,.4,-.4]
};

test("all 29 crop profiles match the TFC 1.21.x Field Guide climate and NPK table", () => {
  assert.deepEqual(Object.keys(CROP_PROFILES).sort(), Object.keys(reference).sort());
  for (const [id, values] of Object.entries(reference)) {
    const crop = CROP_PROFILES[id];
    assert.ok(crop, id + " profile exists");
    const actual = [
      crop.minTemperatureC, crop.maxTemperatureC,
      crop.minHydration, crop.maxHydration,
      crop.nutrientEffects?.nitrogen ?? 0,
      crop.nutrientEffects?.phosphorus ?? 0,
      crop.nutrientEffects?.potassium ?? 0
    ];
    assert.deepEqual(actual, values, id + " climate/NPK");
  }
});

test("TFC crop planting traits remain explicit for water, support, height and spreading", () => {
  assert.equal(CROP_PROFILES.rice.requiresWater, true);
  for (const id of ["green_beans", "tomato"]) assert.equal(CROP_PROFILES[id].requiresStick, true, id);
  assert.equal(CROP_PROFILES.tomato.pickable, true);
  assert.equal(CROP_PROFILES.tomato.bottomStages, 4);
  for (const id of ["maize", "green_beans", "tomato", "sugarcane", "jute", "papyrus"]) {
    assert.equal(CROP_PROFILES[id].twoBlock, true, id);
  }
  for (const id of ["pumpkin", "melon"]) assert.equal(CROP_PROFILES[id].spreading, true, id);
  for (const id of ["red_bell_pepper", "yellow_bell_pepper"]) assert.equal(CROP_PROFILES[id].pickable, true, id);
});

test("generated crop data JSON stays exactly synchronized with canonical crop profiles",()=>{
 const generated=JSON.parse(readFileSync(new URL("../packs/behavior_pack/data/crops.json",import.meta.url),"utf8"));
 assert.deepEqual(generated,CROP_PROFILES);
});
test("all crop climate and hydration ranges are ordered and remain within soil limits",()=>{
 for(const [id,crop] of Object.entries(CROP_PROFILES)){
  assert.ok(Number.isFinite(crop.minTemperatureC)&&Number.isFinite(crop.maxTemperatureC),id+" temperature range");
  assert.ok(crop.minTemperatureC<=crop.maxTemperatureC,id+" temperature order");
  assert.ok(Number.isFinite(crop.minHydration)&&Number.isFinite(crop.maxHydration),id+" hydration range");
  assert.ok(crop.minHydration>=0&&crop.maxHydration<=100&&crop.minHydration<=crop.maxHydration,id+" hydration bounds");
 }
});

test("red and yellow bell pepper plants both yield green bell peppers when picked",()=>{
 assert.equal(CROP_PROFILES.red_bell_pepper.harvest,"tfc:green_bell_pepper");
 assert.equal(CROP_PROFILES.yellow_bell_pepper.harvest,"tfc:green_bell_pepper");
 assert.equal(CROP_PROFILES.red_bell_pepper.pickable,true);
 assert.equal(CROP_PROFILES.yellow_bell_pepper.pickable,true);
});
