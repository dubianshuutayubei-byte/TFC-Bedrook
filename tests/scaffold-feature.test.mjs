import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, access } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const scaffold = path.join(root, "tools/scaffold-feature.mjs");

test("feature scaffold creates service, test, and specification", async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), "tfc-scaffold-"));
  try {
    const result = spawnSync(process.execPath, [scaffold, "--name", "test-feature", "--root", temp], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const service = await readFile(path.join(temp, "packs/behavior_pack/scripts/core/test-feature-service.mjs"), "utf8");
    const unit = await readFile(path.join(temp, "tests/test-feature-service.test.mjs"), "utf8");
    const spec = await readFile(path.join(temp, "docs/spec/features/test-feature.md"), "utf8");
    assert.match(service, /createTestFeatureState/);
    assert.match(unit, /createTestFeatureState/);
    assert.match(spec, /# TestFeature 機能仕様/);
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

test("feature scaffold rejects invalid names and does not overwrite", async () => {
  const temp = await mkdtemp(path.join(os.tmpdir(), "tfc-scaffold-"));
  try {
    const invalid = spawnSync(process.execPath, [scaffold, "--name", "../bad", "--root", temp], { encoding: "utf8" });
    assert.equal(invalid.status, 2);
    const first = spawnSync(process.execPath, [scaffold, "--name", "safe-feature", "--root", temp], { encoding: "utf8" });
    assert.equal(first.status, 0, first.stderr);
    const second = spawnSync(process.execPath, [scaffold, "--name", "safe-feature", "--root", temp], { encoding: "utf8" });
    assert.equal(second.status, 1);
    assert.match(second.stderr, /Refusing to overwrite/);
    await access(path.join(temp, "docs/spec/features/safe-feature.md"));
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});
