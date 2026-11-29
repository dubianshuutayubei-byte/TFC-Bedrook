import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const generator = path.join(root, "tools/scaffold-feature.mjs");

test("feature scaffold generates service and unit-test files", async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), "tfc-scaffold-"));
  try {
    const result = spawnSync(process.execPath, [generator, "--name", "soil-cycle", "--root", temp], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const service = await readFile(path.join(temp, "packs/behavior_pack/scripts/core/soil-cycle-service.mjs"), "utf8");
    const unit = await readFile(path.join(temp, "tests/soil-cycle-service.test.mjs"), "utf8");
    assert.match(service, /createSoilCycleState/);
    assert.match(unit, /soil-cycle-service\.mjs/);
    assert.doesNotMatch(service, /<feature>|<Feature>/);
  } finally { await rm(temp, { recursive: true, force: true }); }
});

test("feature scaffold rejects invalid names and refuses overwrites", async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), "tfc-scaffold-"));
  try {
    const invalid = spawnSync(process.execPath, [generator, "--name", "../bad", "--root", temp], { encoding: "utf8" });
    assert.equal(invalid.status, 2);
    const first = spawnSync(process.execPath, [generator, "--name", "soil", "--root", temp], { encoding: "utf8" });
    assert.equal(first.status, 0, first.stderr);
    const second = spawnSync(process.execPath, [generator, "--name", "soil", "--root", temp], { encoding: "utf8" });
    assert.equal(second.status, 1);
    assert.match(second.stderr, /Refusing to overwrite/);
  } finally { await rm(temp, { recursive: true, force: true }); }
});
