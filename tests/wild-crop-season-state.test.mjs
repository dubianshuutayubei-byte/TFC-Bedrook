import test from "node:test";
import assert from "node:assert/strict";
import { getWildCropSeasonState } from "../packs/behavior_pack/scripts/core/wild-crop-season-state.mjs";

test("wild crops use mature appearance from June through October", () => {
  for (const monthIndex of [5, 6, 7, 8, 9]) {
    assert.deepEqual(getWildCropSeasonState(monthIndex), {
      valid: true,
      mature: true,
      appearance: "mature",
      effectiveMonthIndex: monthIndex,
    });
  }
});

test("wild crops use dead appearance outside the June through October window", () => {
  for (const monthIndex of [0, 1, 2, 3, 4, 10, 11]) {
    assert.deepEqual(getWildCropSeasonState(monthIndex), {
      valid: true,
      mature: false,
      appearance: "dead",
      effectiveMonthIndex: monthIndex,
    });
  }
});

test("invalid calendar months never become mature or dead placements", () => {
  for (const monthIndex of [-1, 12, 1.5, NaN, Infinity, "5", null]) {
    assert.deepEqual(getWildCropSeasonState(monthIndex), {
      valid: false,
      mature: false,
      appearance: "unknown",
      effectiveMonthIndex: null,
    });
  }
});

test("season state results are immutable", () => {
  assert.equal(Object.isFrozen(getWildCropSeasonState(5)), true);
  assert.equal(Object.isFrozen(getWildCropSeasonState(4)), true);
});

test("southern hemisphere shifts the wild-crop maturity window by six months", () => {
  for (const monthIndex of [11, 0, 1, 2, 3]) {
    const state = getWildCropSeasonState(monthIndex, false);
    assert.equal(state.mature, true, `southern month ${monthIndex} should be in its local summer window`);
    assert.equal(state.appearance, "mature");
  }
  for (const monthIndex of [5, 6, 7, 8, 9]) {
    const state = getWildCropSeasonState(monthIndex, false);
    assert.equal(state.mature, false, `southern month ${monthIndex} should be in its local winter window`);
  }
});

test("invalid hemisphere flags are rejected", () => {
  assert.equal(getWildCropSeasonState(5, "south").valid, false);
});
