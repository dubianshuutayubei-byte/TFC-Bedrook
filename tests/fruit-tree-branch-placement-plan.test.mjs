import test from "node:test";
import assert from "node:assert/strict";
import { getFruitTreeBranchPlacementPlan, getFruitTreeStructureLayout } from "../packs/behavior_pack/scripts/core/fruit-tree-structure.mjs";

const trees = ["cherry", "green_apple", "lemon", "olive", "orange", "peach", "plum", "red_apple"];

test("branch migration plans preserve every species layout and create connected horizontal arms", () => {
  for (const treeId of trees) {
    const legacy = getFruitTreeStructureLayout(treeId);
    const plan = getFruitTreeBranchPlacementPlan(treeId);
    const branchKeys = new Set(plan.branches.map(({x,y,z}) => `${x},${y},${z}`));
    const leafKeys = new Set(plan.leaves.map(({x,y,z}) => `${x},${y},${z}`));
    assert.equal(plan.treeId, treeId);
    assert.equal(plan.branches.length, legacy.trunk.length + legacy.branches.reduce((sum, endpoint) => sum + Math.max(Math.abs(endpoint.x), Math.abs(endpoint.z)), 0));
    assert.equal(plan.leaves.length, legacy.leaves.length - (legacy.branches.length * (Math.max(Math.abs(legacy.branches[0].x), Math.abs(legacy.branches[0].z)) - 1)));
    assert.ok(plan.branches.every(branch => branch.type === "tfc:fruit_tree_branch" && branch.treeId === treeId && branch.treeSpecies === treeId));
    assert.ok(plan.leaves.every(leaf => leaf.type === `tfc:plant/${treeId}_leaves`));
    assert.equal(branchKeys.size, plan.branches.length);
    assert.ok([...branchKeys].every(key => !leafKeys.has(key)), treeId + " leaves do not overlap branches");
    assert.ok(Object.isFrozen(plan) && Object.isFrozen(plan.branches) && Object.isFrozen(plan.leaves));
    for (const endpoint of legacy.branches) {
      const dx = Math.sign(endpoint.x), dz = Math.sign(endpoint.z);
      const distance = Math.max(Math.abs(endpoint.x), Math.abs(endpoint.z));
      for (let step = 1; step <= distance; step++) {
        assert.ok(branchKeys.has(`${dx * step},3,${dz * step}`), treeId + " connected arm");
      }
    }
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
