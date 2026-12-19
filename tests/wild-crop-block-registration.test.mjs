import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { WILD_CROP_HABITATS } from "../packs/behavior_pack/scripts/core/wild-crop-habitat-service.mjs";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

const block = JSON.parse(fs.readFileSync(new URL("../packs/behavior_pack/blocks/wild_crop.json", import.meta.url), "utf8"))["minecraft:block"];
const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
const atlas = JSON.parse(fs.readFileSync(new URL("../packs/resource_pack/textures/terrain_texture.json", import.meta.url), "utf8"));

test("every wild crop habitat has a canonical crop profile and valid harvest seed mapping", () => {
  for (const cropId of Object.keys(WILD_CROP_HABITATS)) {
    assert.ok(CROP_PROFILES[cropId], `missing crop profile for ${cropId}`);
    assert.equal(typeof CROP_PROFILES[cropId].seed, "string", `missing seed item for ${cropId}`);
    assert.equal(typeof CROP_PROFILES[cropId].harvest, "string", `missing harvest item for ${cropId}`);
  }
});

test("wild crop block exposes every climate-profile crop type", () => {
  const types = block.description.states["tfc:wild_crop_type"];
  assert.deepEqual([...types].sort(), Object.keys(WILD_CROP_HABITATS).sort());
});

test("wild crop block has a separate harvest state and interaction component", () => {
  assert.deepEqual(block.description.states["tfc:wild_crop_state"], ["immature", "mature", "dead", "harvested"]);
  assert.ok(block.components["tfc:wild_crop_interaction"]);
  assert.match(runtime, /registerCustomComponent\("tfc:wild_crop_interaction"/);
});

test("wild crop block can retain freshwater for naturally generated rice", () => {
  const rules = block.components["minecraft:liquid_detection"]?.detection_rules ?? [];
  assert.ok(rules.some(rule => rule.liquid_type === "water" && rule.can_contain_liquid === true));
  assert.match(runtime, /const isFreshWaterSurface=isFreshWaterBlock\(top\)/);
  assert.match(runtime, /if\(cropId==="rice"&&!isFreshWaterSurface\)continue/);
  assert.match(runtime, /if\(isFreshWaterSurface&&cropId!=="rice"\)continue/);
  assert.match(runtime, /if\(cropId==="rice"\)plant\.setWaterlogged\(true\)/);
});

test("mature wild spreading crops create fruit on seasonal refresh without duplicates", () => {
  assert.match(runtime, /function ensureWildCropSpreadingFruit\(block\)/);
  assert.match(runtime, /if\(next==="mature"\)ensureWildCropSpreadingFruit\(block\)/);
  assert.match(runtime, /neighbor\?\.typeId===profile\.fruitBlock/);
  assert.match(runtime, /target\.setType\(profile\.fruitBlock\)/);
  assert.match(runtime, /if\(initialState==="mature"\)ensureWildCropSpreadingFruit\(plant\)/);
});

test("wild pumpkin and melon fruit spawn beside mature spreading crops and decay when detached", () => {
  for (const [path, cropType, item] of [
    ["../packs/behavior_pack/blocks/pumpkin_fruit.json", "pumpkin", "tfc:pumpkin"],
    ["../packs/behavior_pack/blocks/melon_fruit.json", "melon", "tfc:melon"],
  ]) {
    const fruit = JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"))["minecraft:block"];
    assert.deepEqual(fruit.components["minecraft:tick"], { interval_range: [1200, 1200], looping: true });
    assert.deepEqual(fruit.components["tfc:wild_crop_fruit"], { cropType, item });
  }
  assert.match(runtime, /function ensureWildCropSpreadingFruit\(block\)/);
  assert.match(runtime, /profile\?\.spreading/);
  assert.match(runtime, /target\.setType\(profile\.fruitBlock\)/);
  assert.match(runtime, /if\(initialState==="mature"\)ensureWildCropSpreadingFruit\(plant\)/);
  assert.match(runtime, /function wildCropFruitTick\(block,params=\{\}\)/);
  assert.match(runtime, /neighbor\.permutation\.getState\("tfc:wild_crop_state"\)==="mature"/);
  assert.match(runtime, /if\(!attached\)block\.setType\("minecraft:air"\)/);
  assert.match(runtime, /function wildCropFruitPlayerBreak\(event,params=\{\}\)/);
  assert.match(runtime, /registerCustomComponent\("tfc:wild_crop_fruit"/);
});

test("wild crop block uses a registered resource-pack terrain texture", () => {
  assert.ok(atlas.texture_data[block.components["minecraft:material_instances"]["*"].texture]);
});

test("wild crop generation matches the official TFC 1.21.x dirt ground tag", () => {
  const expectedGround = [
    "minecraft:grass_block",
    "minecraft:dirt",
    "minecraft:coarse_dirt",
    "minecraft:podzol",
    "minecraft:rooted_dirt",
    "minecraft:mycelium",
    "minecraft:moss_block",
    "minecraft:mud",
    "minecraft:muddy_mangrove_roots",
  ];
  const runtimeGround = runtime.match(/const WILD_CROP_NATURAL_GROUND= new Set\(\[([\s\S]*?)\]\);/)?.[1] ?? "";
  const actualGround = [...runtimeGround.matchAll(/"([^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual(actualGround.sort(), expectedGround.sort());
  assert.doesNotMatch(runtimeGround, /minecraft:(?:sand|red_sand|gravel|clay)/);
});


test("wild crop seasonal appearance refresh is local to each ticking crop block", () => {
  const start = runtime.indexOf("function wildCropSeasonTick(block){");
  const end = runtime.indexOf("function wildCropBreak(event){", start);
  assert.ok(start >= 0 && end > start);
  const tick = runtime.slice(start, end);
  assert.match(tick, /getWildCropSeasonState\(monthIndex,isTfcNorthernHemisphere\(block\.location\.z\)\)/);
  assert.match(tick, /const next=hemisphereState\.appearance/);
  assert.match(tick, /block\.setPermutation\(block\.permutation\.withState\("tfc:wild_crop_state",next\)\)/);
  assert.match(tick, /wild crop scheduled seasonal refresh failed/);
});

test("wild crop seasonal visuals refresh on a bounded 1200-tick schedule", () => {
  assert.deepEqual(block.components["minecraft:tick"], { interval_range: [1200, 1200], looping: true });
  assert.match(runtime, /function wildCropSeasonTick\(block\)/);
  assert.match(runtime, /onTick:a=>wildCropSeasonTick\(a\.block\)/);
  assert.doesNotMatch(runtime.slice(runtime.indexOf("function wildCropSeasonTick(block){"), runtime.indexOf("function wildCropBreak(event){")), /current==="harvested"\)return/);
  assert.match(runtime, /wild crop scheduled seasonal refresh failed/);
});
test("tall wild crop variants expose paired block parts and are placed as two-block plants", () => {
  const parts = block.description.states["tfc:wild_crop_part"];
  assert.deepEqual(parts, ["single", "bottom", "top"]);
  const tallCrops = Object.entries(CROP_PROFILES).filter(([, profile]) => profile.twoBlock === true).map(([id]) => id).sort();
  assert.deepEqual(tallCrops, ["green_beans", "jute", "maize", "papyrus", "sugarcane", "tomato"]);
  assert.match(runtime, /const isTallCrop=CROP_PROFILES\[cropId\]\?\.twoBlock===true/);
  assert.match(runtime, /tfc:wild_crop_part.*bottom/);
  assert.match(runtime, /tfc:wild_crop_part.*top/);
});

test("tall wild crop placement rolls back the lower half if the upper half fails", () => {
  assert.match(runtime, /const upperPermutation=isTallCrop\?BlockPermutation\.resolve/);
  assert.match(runtime, /try\{\s*plant\.setPermutation\(lowerPermutation\);\s*(?:if\(cropId==="rice"\)plant\.setWaterlogged\(true\);\s*)?if\(isTallCrop\)upperPlant\.setPermutation\(upperPermutation\);\s*\}catch\(placementError\)/);
  assert.match(runtime, /const originalLowerPermutation=plant\.permutation/);
  assert.match(runtime, /plant\.setPermutation\(originalLowerPermutation\)/);
  assert.match(runtime, /wild crop pair placement failed/);
});

test("breaking either half of a tall wild crop uses the pre-break permutation and clears only its matching partner", () => {
  assert.match(runtime, /function wildCropBreak\(event\)/);
  assert.match(runtime, /event\.brokenBlockPermutation/);
  assert.match(runtime, /const part=broken\.getState\("tfc:wild_crop_part"\)/);
  assert.match(runtime, /const cropType=broken\.getState\("tfc:wild_crop_type"\)/);
  assert.match(runtime, /event\.dimension\.getBlock\(partnerLocation\)/);
  assert.match(runtime, /partner\.permutation\.getState\("tfc:wild_crop_part"\)!==expectedPart/);
  assert.match(runtime, /onBreak:a=>wildCropBreak\(a\)/);
});

test("tall wild crop harvest uses the lower-half-only official player-break loot path", () => {
  assert.match(runtime, /if\(part!=="single"&&part!=="bottom"\)return/);
  assert.match(runtime, /resolveWildCropBreakDrops\(cropType,isMature\)/);
  assert.match(runtime, /onPlayerBreak:a=>wildCropPlayerBreak\(a\)/);
  assert.match(runtime, /onBreak:a=>wildCropBreak\(a\)/);
});

test("every wild crop type, seasonal state, and plant part has its own generated texture permutation", () => {
  const types = block.description.states["tfc:wild_crop_type"];
  const states = block.description.states["tfc:wild_crop_state"];
  const tallCrops = new Set(["green_beans", "jute", "maize", "papyrus", "sugarcane", "tomato"]);
  const expectedCount = types.reduce((sum, cropId) => sum + states.length * (tallCrops.has(cropId) ? 2 : 1), 0);
  assert.equal(expectedCount, 140);
  assert.equal(block.permutations.length, expectedCount);
  for (const cropId of types) {
    for (const state of states) {
      const parts = tallCrops.has(cropId) ? ["bottom", "top"] : ["single"];
      for (const part of parts) {
        const key = part === "single" ? `tfc_wild_${cropId}_${state}` : `tfc_wild_${cropId}_${state}_${part}`;
        assert.ok(atlas.texture_data[key], `missing atlas texture ${key}`);
        assert.ok(block.permutations.some((entry) => entry.condition.includes(`'${cropId}'`) && entry.condition.includes(`'${state}'`) && entry.condition.includes(`'${part}'`)), `missing block permutation ${key}`);
      }
    }
  }
});

test("wild crop discovery checks nearby player chunks every 200 ticks with a bounded cache", () => {
  assert.match(runtime, /system\.runInterval\(\(\)=>\{for\(const player of world\.getAllPlayers\(\)\)\{try\{processWildCropChunk\(player\)/);
  assert.match(runtime, /processWildCropChunk\(player\)[\s\S]*?processedWildCropChunks\.add\(processedKey\)/);
  assert.match(runtime, /processedWildCropChunks\.size>2048\)processedWildCropChunks\.delete/);
  assert.match(runtime, /processWildCropChunk\(player\)[\s\S]*?\},200\);/);
});


test("all plants in a wild-crop patch use the patch center as their stable crop-selection seed", () => {
  assert.match(runtime, /const worldSeed=String\(world\.seed\?\?"0"\)/);
  assert.match(runtime, /selectWildCropForClimate\(\{worldSeed,blockX:originX\+patch\.x,blockZ:originZ\+patch\.z,candidateIndex:patch\.candidateIndex,averageTemperatureC:temperatureC/);
});

test("wild crop chunks deferred near the player remain eligible for a later retry", () => {
  assert.match(runtime, /let deferredByPlayer=false/);
  assert.match(runtime, /if\(dx\*dx\+dz\*dz<64\)\{deferredByPlayer=true;continue;\}/);
  assert.match(runtime, /if\(deferredByPlayer\)return;[\s\S]*?processedWildCropChunks\.add\(processedKey\)/);
});

test("partially generated wild-crop patches resume without duplicating existing plants", () => {
  assert.match(runtime, /if\(top\?\.typeId==="tfc:wild_crop"\|\|top\?\.below\(\)\?\.typeId==="tfc:wild_crop"\)\{\s*patchPlaced\+\+;\s*continue;\s*\}/);
  assert.doesNotMatch(runtime, /const hasExistingWildCrop=candidates\.some/);
  assert.match(runtime, /if\(patchPlaced>=3\)break/);
});

test("wild crop runtime resolves maturity using the local hemisphere for seasonal ticks",()=>{
  const runtime=fs.readFileSync("packs/behavior_pack/scripts/gameplay-runtime.js","utf8");
  assert.match(runtime,/getWildCropSeasonState\(monthIndex,isTfcNorthernHemisphere\(block\.location\.z\)\)/);
  assert.match(runtime,/const next=hemisphereState\.appearance/);
});

test("wild crop maturity is not hardcoded to northern-hemisphere months",()=>{
  assert.match(runtime,/getWildCropSeasonState\(monthIndex,isTfcNorthernHemisphere\(block\.location\.z\)\)/);
  assert.doesNotMatch(runtime,/TFC暦の6〜10月に収穫できます/);
});

test("wild crop player-break drops have no parallel vanilla loot table", () => {
  assert.equal(block.components["minecraft:loot"], undefined);
  assert.equal(block.components["minecraft:loot_table"], undefined);
  assert.match(runtime, /onPlayerBreak:a=>wildCropPlayerBreak\(a\)/);
  assert.match(runtime, /if\(part!==\"single\"&&part!==\"bottom\"\)return/);
  assert.match(runtime, /if\(part!==\"bottom\"&&part!==\"top\"\)return/);
});
