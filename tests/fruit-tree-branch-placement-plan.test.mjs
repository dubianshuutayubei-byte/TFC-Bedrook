import test from "node:test";
import assert from "node:assert/strict";
import { getFruitTreeBranchPlacementPlan, getFruitTreeStructureLayout } from "../packs/behavior_pack/scripts/core/fruit-tree-structure.mjs";

const trees = ["cherry", "green_apple", "lemon", "olive", "orange", "peach", "plum", "red_apple"];

test("branch migration plans preserve every species layout without mutating the legacy structure", () => {
  for (const treeId of trees) {
    const legacy = getFruitTreeStructureLayout(treeId);
    const plan = getFruitTreeBranchPlacementPlan(treeId);
    assert.equal(plan.treeId, treeId);
    assert.equal(plan.branches.length, legacy.trunk.length + legacy.branches.length);
    assert.equal(plan.leaves.length, legacy.leaves.length);
    assert.ok(plan.branches.every(branch => branch.type === "tfc:fruit_tree_branch" && branch.treeId === treeId && branch.treeSpecies === treeId));
    assert.ok(plan.leaves.every(leaf => leaf.type === `tfc:plant/${treeId}_leaves`));
    assert.equal(new Set(plan.branches.map(({x,y,z}) => `${x},${y},${z}`)).size, plan.branches.length);
    assert.ok(Object.isFrozen(plan) && Object.isFrozen(plan.branches) && Object.isFrozen(plan.leaves));
  }
});

test("branch migration plan includes the trunk base at the sapling origin", () => {
  for (const treeId of trees) {
    const plan = getFruitTreeBranchPlacementPlan(treeId);
    assert.ok(plan.branches.some(({x,y,z}) => x === 0 && y === 0 && z === 0), treeId);
  }
});

test("unknown fruit tree species is rejected by branch migration planning", () => {
  assert.throws(() => getFruitTreeBranchPlacementPlan("not_a_tree"), /Unknown fruit tree species/);
});
