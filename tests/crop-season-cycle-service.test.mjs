import test from "node:test";
import assert from "node:assert/strict";
import { advanceSeason, canPlantInSeason, evaluateCropSeason, getCropSeasonFromMonthIndex, getSeasonOrder } from "../packs/behavior_pack/scripts/core/crop-season-cycle-service.mjs";

test("season order is a complete twelve-part annual cycle", () => {
  const seasons = getSeasonOrder();
  assert.equal(seasons.length, 12);
  assert.equal(new Set(seasons).size, 12);
  assert.equal(advanceSeason(seasons[11]), seasons[0]);
});

test("season advancement supports negative and multi-year offsets", () => {
  assert.equal(advanceSeason("early_spring", -1), "late_winter");
  assert.equal(advanceSeason("early_spring", 12), "early_spring");
  assert.equal(advanceSeason("early_spring", 25), "mid_spring");
  assert.equal(advanceSeason("early_spring", 1.5), null);
});

test("planting season restrictions are evaluated without mutating profiles", () => {
  const profile = { plantingSeasons: ["early_spring", "mid_spring", "early_spring"] };
  assert.equal(canPlantInSeason(profile, "early_spring"), true);
  assert.equal(canPlantInSeason(profile, "late_summer"), false);
  assert.deepEqual(profile.plantingSeasons, ["early_spring", "mid_spring", "early_spring"]);
});

test("empty or absent seasonal lists preserve year-round compatibility", () => {
  assert.equal(canPlantInSeason({ id: "legacy_crop" }, "mid_winter"), true);
  assert.deepEqual(evaluateCropSeason({}, "mid_winter"), {
    valid: true, canPlant: true, canGrow: true, canHarvest: true, reason: "in_season"
  });
});

test("growth and harvest windows are reported independently", () => {
  const result = evaluateCropSeason({
    plantingSeasons: ["early_spring"],
    growingSeasons: ["mid_spring", "late_spring"],
    harvestSeasons: ["late_summer"]
  }, "mid_spring");
  assert.deepEqual(result, {
    valid: true, canPlant: false, canGrow: true, canHarvest: false,
    reason: "out_of_planting_season"
  });
  assert.equal(Object.isFrozen(result), true);
});

test("invalid season input is rejected explicitly", () => {
  assert.equal(canPlantInSeason({}, "spring"), false);
  assert.deepEqual(evaluateCropSeason({}, "spring"), {
    valid: false, canPlant: false, canGrow: false, canHarvest: false, reason: "invalid_season"
  });
  assert.equal(advanceSeason("spring"), null);
});

test("TFC calendar month indices map to the twelve crop season segments", () => {
  assert.deepEqual(Array.from({ length: 12 }, (_, index) => getCropSeasonFromMonthIndex(index)), [
    "early_winter", "mid_winter", "early_spring", "mid_spring", "late_spring",
    "early_summer", "mid_summer", "late_summer", "early_autumn", "mid_autumn",
    "late_autumn", "late_winter"
  ]);
  assert.equal(getCropSeasonFromMonthIndex(-1), null);
  assert.equal(getCropSeasonFromMonthIndex(12), null);
  assert.equal(getCropSeasonFromMonthIndex(1.5), null);
});


test("malformed explicit crop season lists fail closed instead of becoming unrestricted",()=>{
 for(const profile of [
  {plantingSeasons:["not_a_season"]},
  {growingSeasons:["spring"]},
  {harvestSeasons:"late_summer"},
  {plantingSeasons:[null]},
 ]){
  assert.equal(canPlantInSeason(profile,"early_spring"),false);
  assert.deepEqual(evaluateCropSeason(profile,"early_spring"),{
   valid:false,canPlant:false,canGrow:false,canHarvest:false,reason:"invalid_season_profile"
  });
 }
});

test("omitted, null and empty season lists remain compatible with year-round legacy crops",()=>{
 for(const profile of [{},{plantingSeasons:null,growingSeasons:null,harvestSeasons:null},{plantingSeasons:[],growingSeasons:[],harvestSeasons:[]}]){
  assert.equal(canPlantInSeason(profile,"mid_winter"),true);
  assert.equal(evaluateCropSeason(profile,"mid_winter").valid,true);
 }
});
