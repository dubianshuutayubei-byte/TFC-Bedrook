import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const config = JSON.parse(fs.readFileSync(path.join(root, "tools/bedrock-compatibility.json"), "utf8"));
const packageJson = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const behavior = JSON.parse(fs.readFileSync(path.join(root, "packs/behavior_pack/manifest.json"), "utf8"));
const resource = JSON.parse(fs.readFileSync(path.join(root, "packs/resource_pack/manifest.json"), "utf8"));

test("central compatibility baseline matches both pack engine declarations", () => {
  assert.deepEqual(behavior.header.min_engine_version, config.target.productVersion);
  assert.deepEqual(resource.header.min_engine_version, config.target.productVersion);
});

test("stable Script API dependencies match manifest and package.json", () => {
  assert.equal(config.scriptApi.track, "stable");
  for (const [name, version] of Object.entries(config.scriptApi.dependencies)) {
    const manifestDependency = behavior.dependencies.find((item) => item.module_name === name);
    assert.ok(manifestDependency, `missing manifest dependency: ${name}`);
    assert.equal(manifestDependency.version, version);
    assert.equal(packageJson.devDependencies[name], version);
    assert.doesNotMatch(version, /(?:beta|preview|internal)/i);
  }
});

test("compatibility policy forbids beta dependencies and requires parity", () => {
  assert.equal(config.policy.allowBetaDependencies, false);
  assert.equal(config.policy.requireManifestAndPackageParity, true);
  assert.equal(config.policy.requireInGameValidationForUpgrade, true);
});
