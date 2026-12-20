import test from "node:test";
import assert from "node:assert/strict";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
import {
  evaluateCropSeason,
  getCropSeasonFromMonthIndex,
  isWildCropMatureInMonthIndex
} from "../packs/behavior_pack/scripts/core/crop-season-cycle-service.mjs";

const seasons = [
  "early_spring", "mid_spring", "late_spring",
  "early_summer", "mid_summer", "late_summer",
  "early_autumn", "mid_autumn", "late_autumn",
  "early_winter", "mid_winter", "late_winter"
];

test("all cultivated TFC crop profiles remain unrestricted unless an official per-crop season is documented", () => {
  assert.equal(Object.keys(CROP_PROFILES).length, 29);
  for (const [cropId, profile] of Object.entries(CROP_PROFILES)) {
    for (const season of seasons) {
      const result = evaluateCropSeason(profile, season);
      assert.equal(result.canPlant, true, cropId + " planting in " + season);
      assert.equal(result.canGrow, true, cropId + " growth in " + season);
      assert.equal(result.canHarvest, true, cropId + " harvest in " + season);
    }
  }
});

test("TFC calendar months map deterministically to the twelve crop season slots", () => {
  assert.deepEqual(Array.from({ length: 12 }, (_, month) => getCropSeasonFromMonthIndex(month)), [
    "early_winter", "mid_winter",
    "early_spring", "mid_spring", "late_spring",
    "early_summer", "mid_summer", "late_summer",
    "early_autumn", "mid_autumn", "late_autumn",
    "late_winter"
  ]);
  assert.equal(getCropSeasonFromMonthIndex(-1), null);
  assert.equal(getCropSeasonFromMonthIndex(12), null);
});

test("wild crop maturity follows the official June-through-October window only", () => {
  for (let month = 0; month < 12; month++) {
    assert.equal(isWildCropMatureInMonthIndex(month), month >= 5 && month <= 9);
  }
});
