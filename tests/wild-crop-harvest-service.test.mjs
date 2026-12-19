import test from "node:test";
import assert from "node:assert/strict";
import { resolveWildCropHarvest, resolveWildCropBreakDrops } from "../packs/behavior_pack/scripts/core/wild-crop-harvest-service.mjs";
import { WILD_CROP_HABITATS } from "../packs/behavior_pack/scripts/core/wild-crop-habitat-service.mjs";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

test("all wild crop habitat entries resolve to registered crop seed profiles", () => {
  for (const cropType of Object.keys(WILD_CROP_HABITATS)) {
    const result = resolveWildCropHarvest(cropType, 5, () => 0);
    assert.equal(result.valid, true, cropType);
    assert.equal(result.mature, true, cropType);
    assert.match(result.seed, /^tfc:.*_seed$/);
    assert.ok(result.amount >= 1 && result.amount <= 3);
    const expectedProduct = cropType === "red_bell_pepper" ? "tfc:red_bell_pepper"
      : cropType === "yellow_bell_pepper" ? "tfc:yellow_bell_pepper"
      : ["pumpkin", "melon"].includes(cropType) ? null : CROP_PROFILES[cropType].harvest;
    assert.equal(result.product, expectedProduct, cropType);
    assert.ok(result.productAmount === 0 || (result.productAmount >= 1 && result.productAmount <= 3));
  }
});

test("official seed counts are one except wheat, barley, oat, rice, and rye (two to three)", () => {
  const multiSeedCrops = ["wheat", "barley", "oat", "rice", "rye"];
  for (const cropType of Object.keys(WILD_CROP_HABITATS)) {
    const low = resolveWildCropHarvest(cropType, 5, () => 0);
    const high = resolveWildCropHarvest(cropType, 5, () => 0.999999);
    assert.equal(low.amount, multiSeedCrops.includes(cropType) ? 2 : 1, cropType);
    assert.equal(high.amount, multiSeedCrops.includes(cropType) ? 3 : 1, cropType);
  }
});

test("red and yellow wild bell peppers drop their matching color item", () => {
  assert.equal(resolveWildCropHarvest("red_bell_pepper", 5, () => 0).product, "tfc:red_bell_pepper");
  assert.equal(resolveWildCropHarvest("yellow_bell_pepper", 5, () => 0).product, "tfc:yellow_bell_pepper");
});

test("official wild pumpkin and melon loot contains seeds but no fruit product", () => {
  for (const cropType of ["pumpkin", "melon"]) {
    const result = resolveWildCropHarvest(cropType, 5, () => 0);
    assert.equal(result.seed, CROP_PROFILES[cropType].seed);
    assert.equal(result.amount, 1);
    assert.equal(result.product, null);
    assert.equal(result.productAmount, 0);
  }
});

test("all ordinary wild crop harvest products use the official one-to-three range", () => {
  for (const cropType of Object.keys(WILD_CROP_HABITATS).filter(id => !["pumpkin", "melon"].includes(id))) {
    const low = resolveWildCropHarvest(cropType, 5, () => 0);
    const high = resolveWildCropHarvest(cropType, 5, () => 0.999999);
    assert.equal(low.productAmount, 1, cropType);
    assert.equal(high.productAmount, 3, cropType);
  }
});

test("wild crops mature only during TFC month indices 5 through 9", () => {
  for (let monthIndex = 0; monthIndex < 12; monthIndex += 1) {
    const result = resolveWildCropHarvest("wheat", monthIndex, () => 0);
    assert.equal(result.mature, monthIndex >= 5 && monthIndex <= 9);
    assert.equal(result.amount, monthIndex >= 5 && monthIndex <= 9 ? 2 : 0);
    assert.equal(result.productAmount, monthIndex >= 5 && monthIndex <= 9 ? 1 : 0);
  }
});

test("unknown crops and invalid months fail closed", () => {
  assert.deepEqual(resolveWildCropHarvest("not_a_crop", 5), {
    valid: false, mature: false, seed: null, amount: 0, product: null, productAmount: 0, reason: "unknown_crop"
  });
  assert.deepEqual(resolveWildCropHarvest("wheat", 12), {
    valid: false, mature: false, seed: null, amount: 0, product: null, productAmount: 0, reason: "invalid_input"
  });
});

test("every wild crop seed and harvest product has a registered item definition", async () => {
  const { access } = await import("node:fs/promises");
  for (const [cropType, profile] of Object.entries(CROP_PROFILES)) {
    for (const itemId of [profile.seed, profile.harvest]) {
      const itemPath = new URL("../packs/behavior_pack/items/" + itemId.split(":")[1] + ".json", import.meta.url);
      await assert.doesNotReject(access(itemPath), `${cropType}: missing item definition for ${itemId}`);
    }
  }
});

test("legacy harvested wild crops stay harvested during the mature season and recover in dormancy", async () => {
  const { readFile } = await import("node:fs/promises");
  const runtime = await readFile(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  const start = runtime.indexOf("function wildCropSeasonTick(block){");
  const end = runtime.indexOf("function wildCropBreak(event){", start);
  assert.ok(start >= 0 && end > start);
  const seasonTick = runtime.slice(start, end);
  assert.match(seasonTick, /if\(current==="harvested"&&next==="mature"\)return/);
  assert.match(seasonTick, /if\(current!==next\)block\.setPermutation\(block\.permutation\.withState\("tfc:wild_crop_state",next\)\)/);
});

test("wild crop harvest follows official block-breaking behavior without a custom interaction harvest", async () => {
  const { readFile } = await import("node:fs/promises");
  const runtime = await readFile(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.doesNotMatch(runtime, /async function wildCropInteract\(player,block\)/);
  assert.match(runtime, /registerCustomComponent\("tfc:wild_crop_interaction",\{onTick:a=>wildCropSeasonTick\(a\.block\),onBreak:a=>wildCropBreak\(a\),onPlayerBreak:a=>wildCropPlayerBreak\(a\)\}\)/);
});

test("harvest results are immutable", () => {
  assert.equal(Object.isFrozen(resolveWildCropHarvest("wheat", 5, () => 0)), true);
});

test("breaking either half of a tall wild crop removes only its matching counterpart", async () => {
  const { readFile } = await import("node:fs/promises");
  const runtime = await readFile(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /function wildCropBreak\(event\)/);
  assert.match(runtime, /event\.brokenBlockPermutation/);
  assert.match(runtime, /const part=broken\.getState\("tfc:wild_crop_part"\)/);
  assert.match(runtime, /const cropType=broken\.getState\("tfc:wild_crop_type"\)/);
  assert.match(runtime, /event\.dimension\.getBlock\(partnerLocation\)/);
  assert.match(runtime, /partner\.permutation\.getState\("tfc:wild_crop_type"\)!==cropType/);
  assert.match(runtime, /partner\.permutation\.getState\("tfc:wild_crop_part"\)!==expectedPart/);
  assert.match(runtime, /partner\.setType\("minecraft:air"\)/);
  assert.match(runtime, /onBreak:a=>wildCropBreak\(a\)/);
});


test("every actual wild-crop harvest output has a registered item definition", async () => {
  const { access } = await import("node:fs/promises");
  for (const cropType of Object.keys(WILD_CROP_HABITATS)) {
    const result = resolveWildCropHarvest(cropType, 5, () => 0);
    for (const itemId of [result.seed, result.product].filter(Boolean)) {
      const itemPath = new URL("../packs/behavior_pack/items/" + itemId.split(":")[1] + ".json", import.meta.url);
      await assert.doesNotReject(access(itemPath), cropType + ": missing actual harvest output item " + itemId);
    }
  }
});


test("wild crop seed rewards map directly to the cultivated crop seed profiles", () => {
  for (const cropType of Object.keys(WILD_CROP_HABITATS)) {
    assert.ok(CROP_PROFILES[cropType], cropType + ": missing cultivated crop profile");
    const wildHarvest = resolveWildCropHarvest(cropType, 5, () => 0);
    assert.equal(wildHarvest.seed, CROP_PROFILES[cropType].seed, cropType + ": wild seed cannot be planted as its matching crop");
  }
});

test("southern hemisphere harvest availability follows its local June through October season", () => {
  for (let monthIndex = 0; monthIndex < 12; monthIndex += 1) {
    const result = resolveWildCropHarvest("wheat", monthIndex, () => 0, false);
    const locallyMature = [11, 0, 1, 2, 3].includes(monthIndex);
    assert.equal(result.mature, locallyMature, `month ${monthIndex}`);
    assert.equal(result.amount, locallyMature ? 2 : 0, `month ${monthIndex}`);
  }
});

test("invalid hemisphere values fail closed", () => {
  assert.equal(resolveWildCropHarvest("wheat", 5, () => 0, "south").valid, false);
});

test("player-breaking a mature wild crop drops official loot once from single or bottom parts", async () => {
  const { readFile } = await import("node:fs/promises");
  const runtime = await readFile(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /function wildCropPlayerBreak\(event\)/);
  assert.match(runtime, /if\(part!=="single"&&part!=="bottom"\)return/);
  assert.match(runtime, /const isMature=broken\.getState\("tfc:wild_crop_state"\)==="mature"/);
  assert.match(runtime, /resolveWildCropBreakDrops\(cropType,isMature\)/);
  assert.match(runtime, /event\.dimension\.spawnItem\(new ItemStack\(itemId,amount\),location\)/);
  assert.match(runtime, /onPlayerBreak:a=>wildCropPlayerBreak\(a\)/);
  assert.match(runtime, /onBreak:a=>wildCropBreak\(a\)/);
});

test("official wild-crop block breaks always drop seeds, including immature plants", () => {
  const immature = resolveWildCropBreakDrops("wheat", false, () => 0);
  assert.equal(immature.valid, true);
  assert.equal(immature.amount, 2);
  assert.equal(immature.product, null);
  assert.equal(immature.productAmount, 0);
  const mature = resolveWildCropBreakDrops("wheat", true, () => 0);
  assert.equal(mature.amount, 2);
  assert.equal(mature.product, CROP_PROFILES.wheat.harvest);
  assert.equal(mature.productAmount, 1);
});

test("wild-crop break loot respects single-seed crops and fruitless pumpkin and melon plants", () => {
  for (const cropType of ["canola", "green_beans", "red_bell_pepper", "yellow_bell_pepper", "pumpkin", "melon"]) {
    const immature = resolveWildCropBreakDrops(cropType, false, () => 0);
    const mature = resolveWildCropBreakDrops(cropType, true, () => 0);
    assert.equal(immature.amount, 1, cropType);
    assert.equal(immature.product, null, cropType);
    assert.equal(mature.productAmount, ["pumpkin", "melon"].includes(cropType) ? 0 : 1, cropType);
  }
});

test("all 29 official player-break loot outputs resolve to registered Bedrock items", async () => {
  const { access } = await import("node:fs/promises");
  const cropTypes = Object.keys(WILD_CROP_HABITATS);
  assert.equal(cropTypes.length, 29);
  for (const cropType of cropTypes) {
    const result = resolveWildCropBreakDrops(cropType, true, () => 0);
    assert.equal(result.valid, true, cropType + ": missing official break-drop profile");
    for (const itemId of [result.seed, result.product].filter(Boolean)) {
      const itemPath = new URL("../packs/behavior_pack/items/" + itemId.split(":")[1] + ".json", import.meta.url);
      await assert.doesNotReject(access(itemPath), cropType + ": missing player-break item " + itemId);
    }
  }
});

test("wild-crop break loot rejects invalid maturity and unknown crop inputs", () => {
  assert.equal(resolveWildCropBreakDrops("wheat", "mature").valid, false);
  assert.equal(resolveWildCropBreakDrops("unknown", true).valid, false);
});

test("player-break handler uses block-break loot and emits seeds independently of maturity", async () => {
  const { readFile } = await import("node:fs/promises");
  const runtime = await readFile(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /resolveWildCropBreakDrops\(cropType,isMature\)/);
  assert.match(runtime, /const isMature=broken\.getState\("tfc:wild_crop_state"\)==="mature"/);
  assert.match(runtime, /onPlayerBreak:a=>wildCropPlayerBreak\(a\)/);
});

test("creative-mode wild crop breaks do not emit survival loot", async () => {
  const { readFile } = await import("node:fs/promises");
  const runtime = await readFile(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /import \{ BlockPermutation, GameMode, ItemStack, system, world \} from "@minecraft\/server"/);
  assert.match(runtime, /if\(event\.player\.getGameMode\(\)===GameMode\.Creative\)return/);
});

test("wild crop seasonal ticks reuse the calendar month until the world day changes", async () => {
  const { readFile } = await import("node:fs/promises");
  const runtime = await readFile(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /let cachedWildCropCalendarDay=null/);
  assert.match(runtime, /let cachedWildCropCalendarMonthIndex=null/);
  assert.match(runtime, /function getWildCropCalendarMonthIndex\(\)/);
  assert.match(runtime, /if\(day!==cachedWildCropCalendarDay\)/);
  assert.match(runtime, /cachedWildCropCalendarMonthIndex=getTfcCalendarDate\(\(\(day%96\)\+96\)%96\)\.monthIndex/);
  assert.match(runtime, /const monthIndex=getWildCropCalendarMonthIndex\(\)/);
});
