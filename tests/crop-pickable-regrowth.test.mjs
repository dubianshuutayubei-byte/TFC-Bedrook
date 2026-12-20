import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canHarvestCrop } from "../packs/behavior_pack/scripts/core/agriculture-service.mjs";

const runtime = readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");

test("pickable harvest resets growth and quality state while preserving the living crop", () => {
  const start = runtime.indexOf("function prepareCropHarvestReset(block,nextAge){");
  const end = runtime.indexOf("\n}\n\nasync function cropInteractUnlocked", start);
  assert.ok(start >= 0 && end > start, "harvest reset helper exists");
  const helper = runtime.slice(start, end);
  for (const [key, value] of [
    ["crop_progress", "0"],
    ["crop_quality", "1"],
    ["crop_yield_weight", "0"],
    ["crop_absorbed_nutrients", "{nitrogen:0,phosphorus:0,potassium:0}"],
    ["crop_expiry", "0"],
    ["crop_expired", "false"],
    ["crop_update_journal", "null"],
    ["crop_spread_parent", "null"],
    ["crop_spread_used", "null"]
  ]) {
    assert.ok(helper.includes('[ "' + key + '"'), key + " reset entry exists");
    assert.ok(helper.includes('["' + key + '",' + value + ']'), key + " resets to baseline");
  }
  assert.ok(helper.includes("block.setPermutation(block.permutation.withState(\"tfc:age\",nextAge))"));
  assert.ok(helper.includes("const restore=()=>"), "failed delivery can restore the previous state");
});

test("pickable crop regrowth requires stage 2 again after harvest resets it to stage 1", () => {
  const pickable = { pickable: true };
  assert.equal(canHarvestCrop(pickable, 1), false);
  assert.equal(canHarvestCrop(pickable, 2), true);
  assert.equal(canHarvestCrop(pickable, 3), true);
  assert.equal(canHarvestCrop({ spreading: true, pickable: true }, 3), false);
});

test("normal crops regrow only after their harvest reset stage 0 returns to maturity", () => {
  const normal = {};
  assert.equal(canHarvestCrop(normal, 0), false);
  assert.equal(canHarvestCrop(normal, 1), false);
  assert.equal(canHarvestCrop(normal, 2), false);
  assert.equal(canHarvestCrop(normal, 3), true);
});
