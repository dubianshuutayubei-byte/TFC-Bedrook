import test from "node:test";
import assert from "node:assert/strict";
import { decodeContainerSourceState } from "../packs/behavior_pack/scripts/core/container-source-state.mjs";

test("missing container source state is a valid empty state", () => {
  assert.deepEqual(decodeContainerSourceState(undefined), {
    ok: true, state: {}, status: "missing"
  });
});

test("valid object container source state is preserved", () => {
  const state = { slots: [{ id: "tfc:food/apple", amount: 2 }], _dropBatchId: "batch-a" };
  assert.deepEqual(decodeContainerSourceState(JSON.stringify(state)), {
    ok: true, state, status: "valid"
  });
});

test("malformed, non-string, null, array, and primitive source states are rejected", () => {
  for (const raw of ["{broken", 12, null, "null", "[]", '"text"', "false"]) {
    assert.equal(decodeContainerSourceState(raw).ok, false, String(raw));
  }
});
