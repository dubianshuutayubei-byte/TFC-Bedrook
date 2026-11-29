import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

test("crucible UI advances mold cooling with the live server tick", async () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const runtime = await readFile(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");
  assert.match(runtime, /coolHeldMold\(stack,system\.currentTick,20\)/);
});

test("partial mold cooling is written back to the selected inventory slot", async () => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const runtime = await readFile(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");
  const partialCooling = runtime.match(/if\(result\.reason==="cooling_in_progress"\)\{([\s\S]*?)\n  \}/);
  assert.ok(partialCooling, "partial cooling branch must exist");
  assert.match(partialCooling[1], /container\.setItem\(slot,stack\)/);
  assert.match(partialCooling[1], /result\.remainingTicksEstimate/);
});
