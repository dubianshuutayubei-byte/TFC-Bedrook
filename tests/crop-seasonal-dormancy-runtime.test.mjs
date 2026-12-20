import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluateCropSeason } from "../packs/behavior_pack/scripts/core/crop-season-cycle-service.mjs";

const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");

test("configured seasonal dormancy pauses nutrient uptake and growth-derived expiry", () => {
  const start = runtime.indexOf("const seasonalElapsedHours=seasonEvaluation.canGrow?elapsedHours:0;");
  const end = runtime.indexOf("const activeGrowthTotalDelta=", start);
  assert.ok(start >= 0 && end > start, "seasonal accounting block exists");
  const section = runtime.slice(start, end);
  assert.match(section, /advanceCropNutrientCycle\(soil,profile,seasonalElapsedHours,growthDelta,absorbed\)/);
  assert.match(section, /calculateCropTotalGrowthDelta\(seasonalElapsedHours\/576,nutrientCycle\.totalConsumed,nutrientsForGrowth\)/);
  assert.match(section, /advanceCropNutrientCycle\(soil,profile,activeGrowthHours,growthDelta,absorbed\)/);
  assert.match(runtime, /if\(!lifecycle\.expired&&cropCanGrow&&age<3\)/);
});

test("an explicitly configured dormant season remains dormant without changing unrestricted profiles", () => {
  const seasonal = { growingSeasons: ["mid_spring", "late_spring"] };
  assert.equal(evaluateCropSeason(seasonal, "early_winter").canGrow, false);
  assert.equal(evaluateCropSeason(seasonal, "mid_spring").canGrow, true);
  assert.equal(evaluateCropSeason({}, "early_winter").canGrow, true);
});

test("crop runtime advances its clock during dormancy so missed dormant time is not replayed later", () => {
  assert.match(runtime, /lastUpdate:nowGameTick/);
  assert.match(runtime, /const nowGameTick=lastUpdate===null\?requestedGameTick:Math\.max\(lastUpdate,requestedGameTick\)/);
});
