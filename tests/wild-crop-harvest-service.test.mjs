import test from "node:test";
import assert from "node:assert/strict";
import { resolveWildCropHarvest } from "../packs/behavior_pack/scripts/core/wild-crop-harvest-service.mjs";
import { WILD_CROP_HABITATS } from "../packs/behavior_pack/scripts/core/wild-crop-habitat-service.mjs";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

test("all wild crop habitat entries resolve to registered crop seed profiles", () => {
  for (const cropType of Object.keys(WILD_CROP_HABITATS)) {
    const result = resolveWildCropHarvest(cropType, 5);
    assert.equal(result.valid, true, cropType);
    assert.equal(result.mature, true, cropType);
    assert.match(result.seed, /^tfc:.*_seed$/);
    assert.equal(result.amount, 1);
    assert.equal(result.product, CROP_PROFILES[cropType].harvest);
    assert.equal(result.productAmount, 1);
  }
});

test("wild crops mature only during TFC month indices 5 through 9", () => {
  for (let monthIndex = 0; monthIndex < 12; monthIndex += 1) {
    const result = resolveWildCropHarvest("wheat", monthIndex);
    assert.equal(result.mature, monthIndex >= 5 && monthIndex <= 9);
    assert.equal(result.amount, monthIndex >= 5 && monthIndex <= 9 ? 1 : 0);
    assert.equal(result.productAmount, monthIndex >= 5 && monthIndex <= 9 ? 1 : 0);
  }
});

test("unknown crops and invalid months fail closed", () => {
  assert.deepEqual(resolveWildCropHarvest("not_a_crop", 5), {
    valid: false, mature: false, seed: null, amount: 0, product: null, productAmount: 0, reason: "unknown_crop"
  });
  assert.deepEqual(resolveWildCropHarvest("wheat", 12), {
    valid: false, mature: false, seed: null, amount: 0, product: null, productAmount: 0, reason: "invalid_input"
  });
});

test("harvest results are immutable", () => {
  assert.equal(Object.isFrozen(resolveWildCropHarvest("wheat", 5)), true);
});
