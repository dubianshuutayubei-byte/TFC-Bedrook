import test from "node:test";
import assert from "node:assert/strict";
import { advanceSeason, canPlantInSeason, evaluateCropSeason, getCropSeasonFromMonthIndex, getSeasonOrder, calculateCropSeasonalGrowthHours } from "../packs/behavior_pack/scripts/core/crop-season-cycle-service.mjs";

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


test("seasonal growth hours count only eligible calendar months across a full TFC year", () => {
  const ticksPerMonth = 8 * 24000;
  const elapsed = calculateCropSeasonalGrowthHours(
    { growingSeasons: ["early_spring", "late_summer"] },
    0,
    ticksPerMonth * 12
  );
  assert.equal(elapsed, 16 * 24);
});

test("seasonal growth interval crosses the annual boundary without losing eligible ticks", () => {
  const ticksPerMonth = 8 * 24000;
  const start = ticksPerMonth * 11 + ticksPerMonth - 1000;
  const end = ticksPerMonth * 12 + 1000;
  const elapsed = calculateCropSeasonalGrowthHours(
    { growingSeasons: ["late_winter", "early_winter"] },
    start,
    end
  );
  assert.equal(elapsed, 2);
});

test("seasonal growth intervals pause exactly at month boundaries", () => {
  const ticksPerMonth = 8 * 24000;
  const start = ticksPerMonth * 2;
  const end = ticksPerMonth * 4;
  assert.equal(
    calculateCropSeasonalGrowthHours({ growingSeasons: ["early_spring"] }, start, end),
    8 * 24
  );
  assert.equal(
    calculateCropSeasonalGrowthHours({ growingSeasons: ["mid_spring"] }, start, end),
    8 * 24
  );
});

test("missing growing-season configuration preserves year-round growth", () => {
  const start = 12000;
  const end = 12000 + 24000 * 3;
  assert.equal(calculateCropSeasonalGrowthHours({}, start, end), 72);
  assert.equal(calculateCropSeasonalGrowthHours(undefined, start, end), 72);
});

test("invalid or reversed tick intervals contribute no seasonal growth", () => {
  assert.equal(calculateCropSeasonalGrowthHours({}, 100, 100), 0);
  assert.equal(calculateCropSeasonalGrowthHours({}, 200, 100), 0);
  assert.equal(calculateCropSeasonalGrowthHours({}, NaN, 1000), 0);
  assert.equal(calculateCropSeasonalGrowthHours({}, 0, Infinity), 0);
});
