import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runtime = readFileSync(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");
const itemDir = join(root, "packs/behavior_pack/items");
const registeredItems = new Set(
  readdirSync(itemDir).filter(name => name.endsWith(".json")).map(name => {
    const item = JSON.parse(readFileSync(join(itemDir, name), "utf8"));
    return item["minecraft:item"]?.description?.identifier;
  }).filter(Boolean)
);

function achievementSeedIds() {
  const start = runtime.indexOf("const TFC_ALL_CROP_SEED_ITEMS=Object.freeze([");
  assert.ok(start >= 0, "all-crop achievement seed list exists");
  const end = runtime.indexOf("]);", start);
  assert.ok(end > start, "all-crop achievement seed list closes");
  return [...runtime.slice(start, end).matchAll(/"([^"]+)"/g)].map(match => match[1]);
}

test("all-crops achievement exactly covers canonical crop profile seeds", () => {
  const expected = Object.values(CROP_PROFILES).map(profile => profile.seed).sort();
  const actual = achievementSeedIds().sort();
  assert.equal(new Set(actual).size, actual.length, "achievement seed list has no duplicates");
  assert.deepEqual(actual, expected);
});

test("every canonical crop seed is registered as a Bedrock item", () => {
  for (const [crop, profile] of Object.entries(CROP_PROFILES)) {
    assert.ok(registeredItems.has(profile.seed), crop + " seed item " + profile.seed);
  }
});

test("crop profile catalogue remains the expected 29 official crop entries", () => {
  assert.equal(Object.keys(CROP_PROFILES).length, 29);
});
