import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const trees = ["cherry", "green_apple", "lemon", "olive", "orange", "peach", "plum", "red_apple"];

test("all fruit saplings connect item placement, ticking growth, and break recovery", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.ok(runtime.includes('registerCustomComponent("tfc:fruit_tree_sapling",{'), "sapling component is registered");
  assert.ok(runtime.includes("onTick:a=>fruitTreeSaplingTick(a.block,a.params??{})"), "sapling tick callback is wired");
  assert.ok(runtime.includes("onPlayerInteract:a=>fruitTreeSaplingInteract(a.player,a.block,a.params??{})"), "sapling interaction callback is wired");
  assert.ok(runtime.includes("onBreak:a=>fruitTreeSaplingBreak(a.block)"), "sapling break callback is wired");

  for (const tree of trees) {
    const block = read(`../packs/behavior_pack/blocks/plant_${tree}_sapling.json`)[ "minecraft:block" ];
    const item = read(`../packs/behavior_pack/items/plant/${tree}_sapling.json`)[ "minecraft:item" ];
    const id = `tfc:plant/${tree}_sapling`;

    assert.equal(block.description.identifier, id, tree + " block id");
    assert.deepEqual(block.description.states["tfc:sapling_status"], ["growing", "mature", "dead"], tree + " status states");
    assert.deepEqual(block.components["tfc:fruit_tree_sapling"], { treeId: tree }, tree + " growth component parameters");
    assert.deepEqual(block.components["minecraft:tick"], { interval_range: [1200, 1200], looping: true }, tree + " recurring growth tick");

    assert.equal(item.description.identifier, id, tree + " item id");
    assert.equal(item.components["minecraft:block_placer"].block, id, tree + " item places its matching sapling");
  }

  assert.match(runtime, /function fruitTreeSaplingBreak\(block\)[\s\S]*writeWorldState\(key,null\)[\s\S]*spawnItem\(new ItemStack\(block\.typeId,1\)/);
});

test("each fruit tree canopy has a registered leaf block with the matching seasonal harvest component", () => {
  for (const tree of trees) {
    const leaf = read(`../packs/behavior_pack/blocks/plant_${tree}_leaves.json`)[ "minecraft:block" ];
    assert.equal(leaf.description.identifier, `tfc:plant/${tree}_leaves`, tree + " leaf block id");
    assert.deepEqual(leaf.components["tfc:fruit_plant"], { plantId: tree }, tree + " seasonal fruit lifecycle");
    assert.deepEqual(leaf.components["minecraft:tick"], { interval_range: [1200, 1200], looping: true }, tree + " leaf lifecycle tick");
    assert.equal(leaf.components["minecraft:collision_box"], false, tree + " canopy collision");
  }
});


test("mature fruit saplings grow into species-tagged dynamic branch blocks", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.ok(runtime.includes('getFruitTreeStructureLayout } from "./core/fruit-tree-structure.mjs"'));
  assert.match(runtime, /function growFruitTreeBranchStructure\(block,treeId\)[\s\S]*current\.setType\("tfc:fruit_tree_branch"\)/);
  assert.match(runtime, /withState\("tfc:tree_species",species\)/);
  assert.match(runtime, /withState\("tfc:branch_role","growing_tip"\)/);
  assert.match(runtime, /createFruitTreeSaplingMatureBranchState\(/);
  assert.match(runtime, /withState\("tfc:branch_stage",initialBranchState\.branchStage\)/);
  assert.match(runtime, /withState\("tfc:sapling_count",initialBranchState\.saplingCount\)/);
  assert.match(runtime, /stemPos:\{x:base\.x,y:base\.y,z:base\.z\}/);
  assert.match(runtime, /if\(state\.status==="mature"\)\{if\(growFruitTreeBranchStructure\(block,treeId\)\)/);
  assert.match(runtime, /if\(advanced\.state\.status==="mature"\)\{if\(growFruitTreeBranchStructure\(block,treeId\)\)/);
});

test("mature saplings become a single growing branch with rollback on initialization failure", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  const start = runtime.indexOf("function growFruitTreeBranchStructure");
  const end = runtime.indexOf("function growFruitTreeStructure", start);
  const implementation = runtime.slice(start, end);
  assert.match(implementation, /current\.setType\("tfc:fruit_tree_branch"\)/);
  assert.match(implementation, /withState\("tfc:branch_stage",initialBranchState\.branchStage\)/);
  assert.match(implementation, /withState\("tfc:branch_role","growing_tip"\)/);
  assert.match(implementation, /writeWorldState\(growthKey,growthState\)/);
  assert.match(implementation, /current\.setType\(oldType\);current\.setPermutation\(oldPermutation\)/);
});


test("branch state synchronization preserves the species discriminator", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /const treeSpecies=current\.getState\("tfc:tree_species"\)/);
  assert.match(runtime, /createFruitTreeBranchBlockStates\(\{neighbors:sampled,branchStage,saplingCount,treeSpecies\}\)/);
});


test("fruit tree leaves persist when player placed and decay when no branch is adjacent", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /function fruitTreeLeafSupportTick\(block\)[\s\S]*evaluateFruitTreeLeafSupport\(\{persistent,adjacentBranches\}\)/);
  assert.match(runtime, /TFC_FRUIT_TREE_LEAF_BLOCKS\.includes\(placedId\)[\s\S]*withState\("tfc:persistent",true\)/);
  assert.match(runtime, /TFC_FRUIT_TREE_LEAF_BLOCKS\.includes\(block\.typeId\)&&fruitTreeLeafSupportTick\(block\)!==true/);
  for (const tree of trees) {
    const leaf = read(`../packs/behavior_pack/blocks/plant_${tree}_leaves.json`)[ "minecraft:block" ];
    assert.equal(leaf.description.states["tfc:persistent"], false, tree + " persistent state default");
  }
});


test("fruit sapling runtime enforces TFC branch-only placement limits during its tick", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  assert.match(runtime, /function fruitTreeSaplingBranchSupport\(block\)[\s\S]*canFruitTreeSaplingSurviveOnBranch\(/);
  assert.match(runtime, /branchStage:below\.permutation\.getState\("tfc:branch_stage"\)/);
  assert.match(runtime, /if\(branchSupport===false\)\{removeUnsupportedFruitTreeSapling\(block\);return;\}/);
  assert.match(runtime, /if\(branchSupport===null\)return/);
});
