import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));

test("fruit tree branch periodically synchronizes state from loaded neighbors", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.ok(runtime.includes('registerCustomComponent("tfc:fruit_tree_branch",{onTick:a=>fruitTreeBranchTick(a.block),onBreak:a=>fruitTreeBranchBreak(a.block)})'));
  assert.match(runtime, /function fruitTreeBranchTick\(block\)[\s\S]*createFruitTreeBranchBlockStates\(\{neighbors:sampled,branchStage,saplingCount,treeSpecies\}\)/);
  assert.match(runtime, /if\(!neighbor\)return/);
  assert.match(runtime, /if\(!below\|\|!beyond\)return/);
});

test("fruit tree branch block schedules bounded neighbor-state refresh", () => {
  const block = read("../packs/behavior_pack/blocks/fruit_tree_branch.json")["minecraft:block"];
  assert.deepEqual(block.components["minecraft:tick"], { interval_range: [1200, 1200], looping: true });
  assert.deepEqual(block.components["tfc:fruit_tree_branch"], {});
});


test("unsupported fruit-tree branches are removed after a complete neighbor sample", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.ok(runtime.includes('import { canFruitTreeBranchSurvive, createFruitTreeBranchBlockStates, evaluateFruitTreeLeafSupport, createFruitTreeBranchGrowthState, advanceFruitTreeBranchGrowthState, resetFruitTreeBranchGrowthState, evaluateFruitTreeBranchClimate, getFruitTreeBranchStageFromStem, consumeFruitTreeBranchGrowthCycles, createFruitTreeSaplingMatureBranchState, canFruitTreeSaplingSurviveOnBranch, canFruitTreeSaplingSurviveOnSoil, FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS, FRUIT_TREE_BRANCH_CALENDAR_TICKS_PER_DAY }'));
  assert.match(runtime, /if\(!canFruitTreeBranchSurvive\(sampled\)\)\{\s*writeWorldState\(growthKey,null\);\s*block\.setType\("minecraft:air"\);\s*return;/);
  assert.match(runtime, /if\(!neighbor\)return/);
  assert.match(runtime, /if\(!below\|\|!beyond\)return/);
});


test("fruit tree branch runtime persists initial growing tips and clocks only growing tips", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /withState\("tfc:branch_stage",initialBranchState\.branchStage\)/);
  assert.match(runtime, /withState\("tfc:sapling_count",initialBranchState\.saplingCount\)/);
  assert.match(runtime, /withState\("tfc:branch_role","growing_tip"\)/);
  assert.match(runtime, /createFruitTreeSaplingMatureBranchState\(/);
  assert.match(runtime, /withState\("tfc:branch_stage",initialBranchState\.branchStage\)/);
  assert.match(runtime, /withState\("tfc:sapling_count",initialBranchState\.saplingCount\)/);
  assert.match(runtime, /const isGrowingTip=branchRole==="growing_tip"/);
  assert.match(runtime, /isGrowingTip\?advanceFruitTreeBranchGrowthState\(savedGrowth,1200\):savedGrowth/);
});


test("fruit tree branch runtime grows only on the official default interval and preflights upward space", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  const service = fs.readFileSync(new URL("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs", import.meta.url), "utf8");
  assert.match(service, /FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS\s*=\s*5\s*\*\s*24\s*\*\s*60\s*\*\s*20/);
  assert.match(runtime, /consumeFruitTreeBranchGrowthCycles\(growthState,FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS\)/);
  assert.match(runtime, /growthCarryoverTicks=consumedGrowth\.state\.ticksSinceUpdate\+FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS\*Math\.max\(0,completedGrowthCycles-1\)/);
  assert.match(runtime, /function tryGrowFruitTreeBranchUpward\(block,stemPos,species,stage,saplingCount,growthCarryoverTicks\)/);
  assert.match(runtime, /if\(!fruitTreeBranchCanGrowInto\(above\)\|\|!fruitTreeBranchCanGrowInto\(aboveTwo\)\)return "blocked"/);
  assert.match(runtime, /withState\("tfc:branch_role","growing_tip"\)/);
  assert.match(runtime, /withState\("tfc:branch_role","body"\)/);
  assert.match(runtime, /growthCarryoverTicks/);
});


test("fruit tree branch upward growth requires a static body below and only terminal tips are marked", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  const structure = fs.readFileSync(new URL("../packs/behavior_pack/scripts/core/fruit-tree-structure.mjs", import.meta.url), "utf8");
  assert.match(runtime, /below\.permutation\.getState\("tfc:branch_role"\)==="body"/);
  assert.match(runtime, /if\(result==="grown"\)return/);
  assert.match(structure, /const hasBranchAbove = seen\.has/);
});


test("blocked fruit tree growing tips settle into static body blocks instead of retrying forever", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /if\(result==="grown"\)return;[\s\S]*withState\("tfc:branch_role","body"\)[\s\S]*writeWorldState\(growthKey,null\)/);
});


test("fruit tree growing tips attempt horizontal branching when upward growth is blocked", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /function tryGrowFruitTreeBranchHorizontally\(block,stemPos,species,stage,saplingCount,growthCarryoverTicks\)/);
  assert.match(runtime, /const attempts=Math\.max\(0,saplingCount-stage\)/);
  assert.match(runtime, /allNeighborsEmpty|for\(const side of directions\)/);
  assert.match(runtime, /const horizontal=tryGrowFruitTreeBranchHorizontally/);
  assert.match(runtime, /withState\("tfc:branch_stage",stage\+1\)/);
  assert.match(runtime, /failed to save horizontal branch growth state/);
});


test("horizontal branch leaf placement never overwrites a new branch", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /const branchTargetKeys=new Set\(selected\.map/);
  assert.match(runtime, /!branchTargetKeys\.has\(key\)/);
  assert.match(runtime, /four horizontal neighbors and one above the new branch/);
});

test("fruit tree branch support accepts only registered plantable soil blocks", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /const FRUIT_TREE_PLANTABLE_SOILS=new Set\([\s\S]*"minecraft:dirt"[\s\S]*"minecraft:farmland"[\s\S]*"tfc:farmland"[\s\S]*\]\)/);
  const start = runtime.indexOf("function fruitTreeBranchNeighborKind");
  const end = runtime.indexOf("\nfunction fruitTreeBranchCanGrowInto", start);
  assert.ok(start >= 0 && end > start);
  const classifier = runtime.slice(start, end);
  assert.doesNotMatch(classifier, /id\.startsWith\("tfc:soil\/"\)|id\.startsWith\("tfc:dirt\/"\)|"minecraft:moss_block"/);
});

test("ground fruit-tree saplings use the TFC plantable-soil support rule", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.ok(runtime.includes('if(below.typeId!=="tfc:fruit_tree_branch")return canFruitTreeSaplingSurviveOnSoil({soilBlockId:below.typeId});'));
});


test("fruit tree sapling stem lookup defers when the 64-block branch scan never reaches a base", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /let reachedBase=false/);
  assert.match(runtime, /if\(branch\.typeId!=="tfc:fruit_tree_branch"\)\{reachedBase=true;break;\}/);
  assert.match(runtime, /if\(!reachedBase\)return null/);
});
