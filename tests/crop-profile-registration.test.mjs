import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CROP_PROFILES, validateCropProfiles } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

const cropBlock = JSON.parse(readFileSync(new URL("../packs/behavior_pack/blocks/crop.json", import.meta.url), "utf8"));
const registeredTypes = cropBlock["minecraft:block"].description.states["tfc:crop_type"];
const itemCatalog = JSON.parse(readFileSync(new URL("../packs/behavior_pack/data/item-catalog.json", import.meta.url), "utf8"));
const catalogItemIds = new Set(Object.values(itemCatalog.categories).flat());
const cropData = JSON.parse(readFileSync(new URL("../packs/behavior_pack/data/crops.json", import.meta.url), "utf8"));

test("all crop profiles are represented in the Bedrock crop block state", () => {
  const names = Object.keys(CROP_PROFILES);
  assert.equal(names.length, 29);
  assert.deepEqual(names.filter(name => !registeredTypes.includes(name)), []);
});

test("every crop profile has a complete climate, hydration, seed and harvest definition", () => {
  for (const [name, profile] of Object.entries(CROP_PROFILES)) {
    assert.ok(Number.isFinite(profile.minTemperatureC), name + " minTemperatureC");
    assert.ok(Number.isFinite(profile.maxTemperatureC), name + " maxTemperatureC");
    assert.ok(Number.isInteger(profile.growthStages) && profile.growthStages >= 2 && profile.growthStages <= 8, name + " growthStages");
    if (profile.twoBlock) assert.ok(Number.isInteger(profile.bottomStages) && profile.bottomStages > 0 && profile.bottomStages < profile.growthStages, name + " bottomStages");
    assert.ok(profile.minTemperatureC <= profile.maxTemperatureC, name + " temperature range");
    assert.ok(Number.isFinite(profile.minHydration), name + " minHydration");
    assert.ok(Number.isFinite(profile.maxHydration), name + " maxHydration");
    assert.ok(profile.minHydration <= profile.maxHydration, name + " hydration range");
    assert.match(profile.seed, /^tfc:[a-z0-9_]+$/);
    assert.match(profile.harvest, /^tfc:[a-z0-9_]+$/);
  }
});

test("every crop seed and harvest output is present in the item catalogue", () => {
  for (const [crop, profile] of Object.entries(CROP_PROFILES)) {
    for (const field of ["seed", "harvest"]) {
      const itemId = profile[field].replace(/^tfc:/, "");
      assert.ok(catalogItemIds.has(itemId), crop + " " + field + " item " + profile[field] + " must be catalogued");
    }
  }
});

test("crop seed identifiers are unique", () => {
  const seeds = Object.values(CROP_PROFILES).map(profile => profile.seed);
  assert.equal(new Set(seeds).size, seeds.length);
});

test("special crop requirements are explicitly declared", () => {
  assert.equal(CROP_PROFILES.rice.requiresWater, true);
  assert.equal(CROP_PROFILES.green_beans.requiresStick, true);
  assert.equal(CROP_PROFILES.tomato.requiresStick, true);
  assert.equal(CROP_PROFILES.tomato.pickable, true);
  assert.equal(CROP_PROFILES.tomato.bottomStages, 4);
  assert.equal(CROP_PROFILES.red_bell_pepper.firstHarvestAge, 5);
  assert.equal(CROP_PROFILES.yellow_bell_pepper.firstHarvestAge, 5);
  assert.equal(CROP_PROFILES.maize.twoBlock, true);
  assert.equal(CROP_PROFILES.sugarcane.twoBlock, true);
  assert.equal(CROP_PROFILES.jute.twoBlock, true);
  assert.equal(CROP_PROFILES.papyrus.twoBlock, true);
});

test("all 29 crop profiles pass strict nutrient and lifecycle validation", () => {
  assert.deepEqual(validateCropProfiles(CROP_PROFILES), []);
  for (const [name, profile] of Object.entries(CROP_PROFILES)) {
    for (const nutrient of ["nitrogen", "phosphorus", "potassium"]) {
      assert.ok(Number.isFinite(profile.nutrientEffects[nutrient] ?? 0), name + " " + nutrient + " effect");
      assert.ok(Number.isFinite(profile.nutrientDemand[nutrient] ?? 0), name + " " + nutrient + " demand");
      assert.ok((profile.nutrientDemand[nutrient] ?? 0) >= 0, name + " " + nutrient + " demand is nonnegative");
    }
    if (profile.category === "legume") {
      assert.ok(profile.nutrientEffects.nitrogen > 0, name + " should replenish nitrogen");
    }
    if (profile.category === "cover") {
      assert.ok(["nitrogen", "phosphorus", "potassium"].every(nutrient => profile.nutrientEffects[nutrient] > 0),
        name + " should improve all soil nutrient reserves");
    }
    if (profile.spreading) assert.ok(profile.fruitBlock, name + " spreading fruit block");
    if (profile.pickable && profile.twoBlock) assert.equal(profile.requiresStick, true, name + " pickable climbing crop requires a stick");
  }
});

test("crop profile validator rejects malformed nutrient effects and lifecycle flags", () => {
  assert.ok(validateCropProfiles({
    test_crop: {
      ...CROP_PROFILES.wheat,
      nutrientEffects: { nitrogen: Number.NaN },
      twoBlock: "yes"
    }
  }).includes("test_crop:invalid_nutrientEffects_nitrogen"));
  assert.ok(validateCropProfiles({
    test_crop: { ...CROP_PROFILES.wheat, twoBlock: "yes" }
  }).includes("test_crop:invalid_twoBlock"));
});


test("crop catalogue validation rejects invalid ids and duplicate seed or fruit references", () => {
  assert.ok(validateCropProfiles({
    "Invalid Crop": { ...CROP_PROFILES.wheat }
  }).includes("Invalid Crop:invalid_crop_id"));

  const duplicateSeed = {
    wheat: { ...CROP_PROFILES.wheat },
    copied_wheat: { ...CROP_PROFILES.barley, seed: CROP_PROFILES.wheat.seed }
  };
  assert.ok(validateCropProfiles(duplicateSeed).some(error => error.startsWith("copied_wheat:duplicate_seed_wheat")));

  const duplicateFruit = {
    pumpkin: { ...CROP_PROFILES.pumpkin },
    melon: { ...CROP_PROFILES.melon, fruitBlock: CROP_PROFILES.pumpkin.fruitBlock }
  };
  assert.ok(validateCropProfiles(duplicateFruit).includes("melon:duplicate_fruitBlock_pumpkin"));
  assert.ok(validateCropProfiles({
    pumpkin: { ...CROP_PROFILES.pumpkin, category: "vegetable" }
  }).includes("pumpkin:spreading_category_mismatch"));
  assert.ok(validateCropProfiles({
    red_bell_pepper: { ...CROP_PROFILES.red_bell_pepper, category: "cereal" }
  }).includes("red_bell_pepper:pickable_category_mismatch"));
});

test("crop profile catalogue and nested nutrient records are immutable", () => {
  assert.equal(Object.isFrozen(CROP_PROFILES), true);
  for (const profile of Object.values(CROP_PROFILES)) {
    assert.equal(Object.isFrozen(profile), true);
    assert.equal(Object.isFrozen(profile.nutrientDemand), true);
    assert.equal(Object.isFrozen(profile.nutrientEffects), true);
  }
  assert.throws(() => { CROP_PROFILES.wheat.nutrientDemand.nitrogen = 1; }, TypeError);
});

test("crop profile validator rejects invalid crop growth stage metadata",()=>{
 assert.ok(validateCropProfiles({wheat:{...CROP_PROFILES.wheat,growthStages:1}}).includes("wheat:invalid_growthStages"));
 assert.ok(validateCropProfiles({maize:{...CROP_PROFILES.maize,bottomStages:6}}).includes("maize:invalid_bottomStages"));
 assert.ok(validateCropProfiles({wheat:{...CROP_PROFILES.wheat,bottomStages:2}}).includes("wheat:unexpected_bottomStages"));
 assert.ok(validateCropProfiles({red_bell_pepper:{...CROP_PROFILES.red_bell_pepper,firstHarvestAge:7}}).includes("red_bell_pepper:invalid_firstHarvestAge"));
});

test("crop profile validator accepts optional season windows and rejects malformed or duplicate seasons", () => {
  const clone = () => Object.fromEntries(Object.entries(CROP_PROFILES).map(([id, profile]) => [
    id, { ...profile, nutrientDemand: { ...profile.nutrientDemand }, nutrientEffects: { ...profile.nutrientEffects } }
  ]));
  const valid = clone();
  valid.wheat.plantingSeasons = ["early_spring", "mid_spring"];
  valid.wheat.growingSeasons = ["early_spring", "mid_spring", "late_spring"];
  valid.wheat.harvestSeasons = ["late_summer", "early_autumn"];
  assert.deepEqual(validateCropProfiles(valid), []);

  const invalid = clone();
  invalid.wheat.plantingSeasons = ["spring"];
  invalid.barley.growingSeasons = ["mid_spring", "mid_spring"];
  invalid.oat.harvestSeasons = "late_summer";
  invalid.rice.plantingSeasons = ["spring"];
  const errors = validateCropProfiles(invalid);
  assert.ok(errors.includes("wheat:invalid_plantingSeasons"));
  assert.ok(errors.includes("barley:duplicate_growingSeasons"));
  assert.ok(errors.includes("oat:invalid_harvestSeasons"));
  assert.ok(errors.includes("rice:invalid_plantingSeasons"));
});

test("crop profile validator rejects incompatible structural crop flags",()=>{
 const supportedSingle={...CROP_PROFILES.wheat,requiresStick:true};
 assert.ok(validateCropProfiles({supported_single:supportedSingle}).includes("supported_single:stick_requires_twoBlock"));
 const pickableTall={...CROP_PROFILES.red_bell_pepper,twoBlock:true};
 assert.ok(validateCropProfiles({pickable_tall:pickableTall}).includes("pickable_tall:pickable_twoBlock_requiresStick"));
 const dualHarvest={...CROP_PROFILES.pumpkin,pickable:true,category:"pickable_vegetable"};
 assert.ok(validateCropProfiles({dual_harvest:dualHarvest}).includes("dual_harvest:spreading_cannot_be_pickable"));
});


test("crop profile validator treats omitted, null and empty season lists as unrestricted",()=>{
 for(const seasons of [undefined,null,[]]){
  const profile={...CROP_PROFILES.wheat,nutrientDemand:{...CROP_PROFILES.wheat.nutrientDemand},nutrientEffects:{...CROP_PROFILES.wheat.nutrientEffects}};
  if(seasons!==undefined) profile.plantingSeasons=seasons;
  assert.deepEqual(validateCropProfiles({wheat:profile}),[]);
 }
});


test("runtime crop JSON stays in sync with the canonical crop profile catalogue", () => {
  assert.deepEqual(cropData, CROP_PROFILES);
});
