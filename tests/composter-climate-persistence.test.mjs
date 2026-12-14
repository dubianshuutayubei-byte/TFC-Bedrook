import test from "node:test";
import assert from "node:assert/strict";
import {
  advanceComposterState,
  calculateComposterReadyTicks,
  createComposterState
} from "../packs/behavior_pack/scripts/core/composter-service.mjs";

test("regional climate changes recalculate compost duration without resetting saved progress", () => {
  const saved = createComposterState({
    green: 16,
    brown: 16,
    lastUpdateTick: 1000
  });
  const elapsedTick = 241000;

  const dryClimate = advanceComposterState(saved, {
    nowTick: elapsedTick,
    averageRainfallMm: 100
  });
  assert.equal(dryClimate.ready, false);

  // Simulates a world reload followed by loading a wetter regional climate.
  // The persisted start tick is unchanged; only the required duration is recalculated.
  const wetterClimate = advanceComposterState(dryClimate, {
    nowTick: elapsedTick,
    averageRainfallMm: 250
  });
  assert.equal(wetterClimate.ready, true);
  assert.equal(wetterClimate.lastUpdateTick, saved.lastUpdateTick);
  assert.equal(dryClimate.lastUpdateTick, saved.lastUpdateTick);
});

test("composter rainfall thresholds remain bounded and deterministic after reload", () => {
  const saved = createComposterState({
    green: 16,
    brown: 16,
    lastUpdateTick: 500
  });
  const restored = createComposterState(saved);
  assert.equal(restored.lastUpdateTick, 500);
  assert.equal(
    calculateComposterReadyTicks({ averageRainfallMm: 100 }),
    calculateComposterReadyTicks({ averageRainfallMm: 100 })
  );
  assert.ok(
    calculateComposterReadyTicks({ averageRainfallMm: 250 }) <
    calculateComposterReadyTicks({ averageRainfallMm: 100 })
  );
});
