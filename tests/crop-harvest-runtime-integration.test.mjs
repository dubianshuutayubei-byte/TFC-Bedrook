import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runtime = readFileSync(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");
const breakHandlerStart = runtime.indexOf('if(brokenId==="tfc:crop")');
const breakHandler = runtime.slice(breakHandlerStart, runtime.indexOf("const seeds=WILD_SEED_DROPS", breakHandlerStart));

test("spreading crops retain their plant, produce separate fruit blocks and return seed when uprooted", () => {
  for (const [cropId, profile] of Object.entries(CROP_PROFILES).filter(([, value]) => value.spreading === true)) {
    assert.ok(profile.fruitBlock, cropId + ": missing fruit block");
    assert.ok(existsSync(join(root, "packs/behavior_pack/blocks", profile.fruitBlock.slice(4) + ".json")), cropId + ": missing fruit block definition");
    assert.match(runtime, new RegExp('if\\(brokenId==="tfc:crop"\\)[\\s\\S]*?profile\\.spreading\\)[\\s\\S]*?spawnBreakDrop\\(player,profile\\.seed,1'));
    assert.match(runtime, /if\(!lifecycle\.expired&&profile\.spreading&&\(age>=3\|\|nextAge===3\)\)trySpreadFruit\(block,profile\)/);
  }
});

test("pumpkin and melon fruit blocks drop their matching food item when broken", () => {
  for (const [blockId, itemId] of [["tfc:pumpkin_fruit", "tfc:pumpkin"], ["tfc:melon_fruit", "tfc:melon"]]) {
    assert.match(runtime, new RegExp('if\\(brokenId==="' + blockId.replace(":", "\\:") + '"\\)spawnBreakDrop\\(player,"' + itemId.replace(":", "\\:") + '",1'));
    const block = JSON.parse(readFileSync(join(root, "packs/behavior_pack/blocks", blockId.slice(4) + ".json"), "utf8"));
    assert.equal(block["minecraft:block"].description.identifier, blockId);
  }
});

test("spreading crops are excluded from ordinary crop harvest and ordinary seed-plus-yield delivery", () => {
  const start = runtime.indexOf("function cropInteractUnlocked");
  const end = runtime.indexOf("async function cropInteract", start);
  const interaction = runtime.slice(start, end);
  assert.match(interaction, /if\(profile\.spreading\)return/);
  assert.match(interaction, /giveCropOutputs\(player,\[\[profile\.harvest,yieldCount\],\[profile\.seed,1\]\]\)/);
  assert.ok(interaction.indexOf("if(profile.spreading)return") < interaction.indexOf("giveCropOutputs(player,[[profile.harvest,yieldCount],[profile.seed,1]])"));
});

test("every two-block crop has counterpart cleanup and uses counterpart maturity for break drops", () => {
  const twoBlock = Object.entries(CROP_PROFILES).filter(([, profile]) => profile.twoBlock === true);
  assert.ok(twoBlock.length >= 1);
  assert.match(breakHandler, /resolveTwoBlockCropBreak\(\{part,cropType,age\}\)/);
  assert.match(breakHandler, /harvestAge=counterpart\.harvestAge/);
  assert.match(breakHandler, /if\(counterpart\.counterpartMatches\)other\.setType\("minecraft:air"\)/);
  assert.match(breakHandler, /canHarvestCrop\(profile,harvestAge\)/);
});
