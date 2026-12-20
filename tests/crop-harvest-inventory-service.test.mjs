import test from "node:test";
import assert from "node:assert/strict";
import { planCropOutputDelivery } from "../packs/behavior_pack/scripts/core/crop-harvest-inventory-service.mjs";

test("crop harvest planner fills matching stacks before allocating empty slots", () => {
  const result = planCropOutputDelivery([
    { typeId: "tfc:grain", amount: 60, maxAmount: 64, hasLore: false },
    null,
    { typeId: "tfc:grain", amount: 10, maxAmount: 64, hasLore: false }
  ], [["tfc:grain", 8]], { "tfc:grain": 64 });
  assert.equal(result.ok, true);
  assert.deepEqual(result.operations, [
    { kind: "existing", index: 0, amount: 64, originalAmount: 60 },
    { kind: "existing", index: 2, amount: 14, originalAmount: 10 }
  ]);
});

test("crop harvest planner reserves all outputs before inventory mutation", () => {
  const result = planCropOutputDelivery([
    { typeId: "tfc:grain", amount: 63, maxAmount: 64, hasLore: false },
    null
  ], [["tfc:grain", 2], ["tfc:wheat_seed", 1]], {
    "tfc:grain": 64,
    "tfc:wheat_seed": 64
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "insufficient_space");
  assert.deepEqual(result.operations, []);
});

test("crop harvest planner does not merge into freshness-lore stacks", () => {
  const result = planCropOutputDelivery([
    { typeId: "tfc:grain", amount: 20, maxAmount: 64, hasLore: true },
    null
  ], [["tfc:grain", 3]], { "tfc:grain": 64 });
  assert.equal(result.ok, true);
  assert.deepEqual(result.operations, [
    { kind: "new", index: 1, id: "tfc:grain", amount: 3 }
  ]);
});

test("crop harvest planner handles multiple outputs without reusing a reserved slot", () => {
  const result = planCropOutputDelivery([null, null, null], [
    ["tfc:grain", 65],
    ["tfc:wheat_seed", 1]
  ], { "tfc:grain": 64, "tfc:wheat_seed": 64 });
  assert.equal(result.ok, true);
  assert.deepEqual(result.operations, [
    { kind: "new", index: 0, id: "tfc:grain", amount: 64 },
    { kind: "new", index: 1, id: "tfc:grain", amount: 1 },
    { kind: "new", index: 2, id: "tfc:wheat_seed", amount: 1 }
  ]);
});

test("crop harvest planner rejects invalid stack limits and output identifiers", () => {
  assert.equal(planCropOutputDelivery([null], [["tfc:grain", 1]], {}).reason, "invalid_max_stack_size");
  assert.equal(planCropOutputDelivery([null], [["", 1]], {}).reason, "invalid_output");
});

test("crop harvest planner rejects fractional, non-positive and unsafe output amounts", () => {
  for (const amount of [0, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, "3"]) {
    const result = planCropOutputDelivery([null], [["tfc:grain", amount]], { "tfc:grain": 64 });
    assert.equal(result.ok, false, String(amount));
    assert.equal(result.reason, "invalid_output_amount", String(amount));
    assert.deepEqual(result.operations, []);
  }
});

test("crop harvest planner rejects corrupt existing stack amounts before planning delivery", () => {
  for (const amount of [0, -1, 1.5, 65, NaN, Infinity]) {
    const result = planCropOutputDelivery([
      { typeId: "tfc:grain", amount, maxAmount: 64, hasLore: false },
      null
    ], [["tfc:grain", 1]], { "tfc:grain": 64 });
    assert.equal(result.ok, false, String(amount));
    assert.equal(result.reason, "invalid_existing_stack", String(amount));
    assert.deepEqual(result.operations, []);
  }
});
