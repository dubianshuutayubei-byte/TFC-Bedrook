import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runtime = readFileSync(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");

test("all 29 crop seed items resolve to exactly one cultivated crop profile", () => {
  const entries = Object.entries(CROP_PROFILES);
  assert.equal(entries.length, 29);
  const seeds = entries.map(([, profile]) => profile.seed);
  assert.equal(new Set(seeds).size, entries.length, "each crop must have a unique planting seed");
  for (const [cropType, profile] of entries) {
    assert.match(profile.seed, /^tfc:[a-z0-9_]+$/);
    const itemPath = join(root, "packs/behavior_pack/items", profile.seed.slice(4) + ".json");
    assert.ok(existsSync(itemPath), cropType + ": missing seed item definition " + profile.seed);
    const item = JSON.parse(readFileSync(itemPath, "utf8"));
    assert.ok(item["minecraft:item"], cropType + ": seed item must be a Bedrock item definition");
    assert.equal(entries.filter(([, candidate]) => candidate.seed === profile.seed).length, 1);
  }
});

test("farmland interaction consumes the matching seed and plants its matching crop type", () => {
  assert.match(runtime, /registerCustomComponent\("tfc:farmland_interaction",\{onPlayerInteract:a=>void farmlandInteract\(a\.player,a\.block\)/);
  assert.match(runtime, /const seedProfile=Object\.values\(CROP_PROFILES\)\.find\(profile=>profile\.seed===held\?\.typeId\)/);
  assert.match(runtime, /const cropType=Object\.keys\(CROP_PROFILES\)\.find\(key=>CROP_PROFILES\[key\]===seedProfile\)/);
  assert.match(runtime, /if\(take\(player,seedProfile\.seed,1\)\)/);
  assert.match(runtime, /withState\("tfc:crop_type",cropType\)/);
  assert.match(runtime, /evaluateCropSeason\(seedProfile,season\)/);
  assert.match(runtime, /evaluateCropPlantingConditions\(seedProfile,/);
});

test("special planting requirements are enforced before a seed is consumed", () => {
  assert.match(runtime, /const isRice=cropType==="rice"/);
  assert.match(runtime, /isFreshWaterBlock\(top\)/);
  assert.match(runtime, /seedProfile\.twoBlock\?\(top\.above\(\)\?\.isAir\?2:1\):1/);
  assert.match(runtime, /if\(!planting\.suitable\)[\s\S]*?return;\}if\(take\(player,seedProfile\.seed,1\)\)/);
  assert.match(runtime, /seedProfile\.twoBlock\?\(top\.above\(\)\?\.isAir\?2:1\):1/);
  assert.match(runtime, /profile\.supportRequired/);
});
