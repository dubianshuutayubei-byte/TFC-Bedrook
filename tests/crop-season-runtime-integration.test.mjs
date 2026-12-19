import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
import { evaluateCropSeason, getCropSeasonFromMonthIndex } from "../packs/behavior_pack/scripts/core/crop-season-cycle-service.mjs";
import { advanceCropLifecycle, canHarvestCrop } from "../packs/behavior_pack/scripts/core/agriculture-service.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runtime = readFileSync(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");
const cropTick = runtime.slice(runtime.indexOf("function cropTick(block){"), runtime.indexOf("function fireTick", runtime.indexOf("function cropTick(block){")));
const cropInteract = runtime.slice(runtime.indexOf("function cropInteractUnlocked"), runtime.indexOf("function ", runtime.indexOf("function cropInteractUnlocked") + 24));

test("all crop profiles deliberately default to year-round planting, growth and harvest unless a window is declared", () => {
  for (const [id, profile] of Object.entries(CROP_PROFILES)) {
    for (const field of ["plantingSeasons", "growingSeasons", "harvestSeasons"]) {
      if (profile[field] === undefined) {
        assert.equal(evaluateCropSeason(profile, "mid_summer")[field === "plantingSeasons" ? "canPlant" : field === "growingSeasons" ? "canGrow" : "canHarvest"], true, id + ": " + field);
      }
    }
  }
  assert.equal(Object.keys(CROP_PROFILES).length, 29);
});

test("runtime crop growth is gated by historical growing seasons and seasonal nutrient clock",()=>{
  assert.match(cropTick,/calculateCropSeasonalGrowthHours\(profile,lastUpdate,nowGameTick\)/);
  assert.match(cropTick,/const growing=evaluation\.suitable&&hasWater&&hasSupport&&hasSpace&&age<3/);
  assert.match(cropTick,/const seasonalGrowthHours=calculateCropSeasonalGrowthHours\(profile,lastUpdate,nowGameTick\)/);
  assert.match(cropTick,/advanceCropNutrientCycle\(soil,profile,seasonalGrowthHours/);
});

test("runtime harvest requires maturity, a valid crop state and the configured harvest season", () => {
  assert.match(cropInteract, /const canHarvest=canHarvestCrop\(profile,age\)&&seasonEvaluation\.canHarvest/);
  assert.match(cropInteract, /if\(!canHarvestCrop\(profile,currentAge\)\|\|!currentSeasonEvaluation\.canHarvest\)/);
  assert.match(cropInteract, /if\(readWorldState\(posKey\(block,"crop_expired"\),false\)===true\)/);
});

test("mature crops accumulate expiry while healthy immature crops can continue growing", () => {
  const mature = advanceCropLifecycle(0, 24, { growing: true, healthy: true, mature: true, matureElapsedHours: 24 });
  const immature = advanceCropLifecycle(0, 24, { growing: true, healthy: true, mature: false, matureElapsedHours: 0 });
  assert.ok(mature.expiry > 0);
  assert.equal(immature.expiry, 0);
  assert.equal(advanceCropLifecycle(0, 1, { healthy: false }).expired, true);
});

test("the twelve TFC months map to valid season identifiers used by runtime crop checks", () => {
  for (let month = 0; month < 12; month++) {
    const season = getCropSeasonFromMonthIndex(month);
    assert.equal(typeof season, "string");
    assert.equal(evaluateCropSeason(CROP_PROFILES.wheat, season).valid, true);
  }
  assert.equal(getCropSeasonFromMonthIndex(12), null);
});

test("all ordinary crops use the shared maturity threshold check", () => {
  for (const [id, profile] of Object.entries(CROP_PROFILES)) {
    assert.equal(canHarvestCrop(profile, 2), profile.pickable === true, id + " maturity threshold");
    assert.equal(canHarvestCrop(profile, 3), profile.spreading !== true, id + " mature harvest availability");
  }
});
