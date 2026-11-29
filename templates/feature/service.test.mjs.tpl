import test from "node:test";
import assert from "node:assert/strict";
import { create<Feature>State, advance<Feature> } from "../packs/behavior_pack/scripts/core/<feature>-service.mjs";

test("<feature> state is normalized", () => {
  assert.equal(create<Feature>State({ progress: 150 }).progress, 100);
  assert.equal(create<Feature>State({ progress: -5 }).progress, 0);
  assert.equal(create<Feature>State({}).progress, 0);
});

test("<feature> progress advances within bounds", () => {
  assert.equal(advance<Feature>({ progress: 20 }, 15).progress, 35);
  assert.equal(advance<Feature>({ progress: 95 }, 20).progress, 100);
});
