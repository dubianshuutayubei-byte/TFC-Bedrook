import test from "node:test";
import assert from "node:assert/strict";
import { getWildCropSeasonState } from "../packs/behavior_pack/scripts/core/wild-crop-season-state.mjs";

test("wild crops use mature appearance from June through October", () => {
  for (const monthIndex of [5, 6, 7, 8, 9]) {
    assert.deepEqual(getWildCropSeasonState(monthIndex), {
      valid: true,
      mature: true,
      appearance: "mature",
    });
  }
});

test("wild crops use dead appearance outside the June through October window", () => {
  for (const monthIndex of [0, 1, 2, 3, 4, 10, 11]) {
    assert.deepEqual(getWildCropSeasonState(monthIndex), {
      valid: true,
      mature: false,
      appearance: "dead",
    });
  }
});

test("invalid calendar months never become mature or dead placements", () => {
  for (const monthIndex of [-1, 12, 1.5, NaN, Infinity, "5", null]) {
    assert.deepEqual(getWildCropSeasonState(monthIndex), {
      valid: false,
      mature: false,
      appearance: "unknown",
    });
  }
});

test("season state results are immutable", () => {
  assert.equal(Object.isFrozen(getWildCropSeasonState(5)), true);
  assert.equal(Object.isFrozen(getWildCropSeasonState(4)), true);
});
