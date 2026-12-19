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

test("every wild crop seed and harvest product has a registered item definition", async () => {
  const { access } = await import("node:fs/promises");
  for (const [cropType, profile] of Object.entries(CROP_PROFILES)) {
    for (const itemId of [profile.seed, profile.harvest]) {
      const itemPath = new URL("../packs/behavior_pack/items/" + itemId.split(":")[1] + ".json", import.meta.url);
      await assert.doesNotReject(access(itemPath), `${cropType}: missing item definition for ${itemId}`);
    }
  }
});

test("wild crop runtime delivers both configured seeds and crop products", async () => {
  const { readFile } = await import("node:fs/promises");
  const runtime = await readFile(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /const outputs=\[\[harvest\.seed,harvest\.amount\]\]/);
  assert.match(runtime, /outputs\.push\(\[harvest\.product,harvest\.productAmount\]\)/);
  assert.match(runtime, /giveCropOutputs\(player,outputs\)/);
});

test("harvest results are immutable", () => {
  assert.equal(Object.isFrozen(resolveWildCropHarvest("wheat", 5)), true);
});
