import test from "node:test";
import assert from "node:assert/strict";
import { getFruitTreeBranchPlacementPlan, getFruitTreeStructureLayout } from "../packs/behavior_pack/scripts/core/fruit-tree-structure.mjs";

const trees = ["cherry", "green_apple", "lemon", "olive", "orange", "peach", "plum", "red_apple"];
const offsets = [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];

test("branch migration plans preserve every species layout and connect all canopy layers", () => {
  for (const treeId of trees) {
    const legacy = getFruitTreeStructureLayout(treeId);
    const plan = getFruitTreeBranchPlacementPlan(treeId);
    const branchKeys = new Set(plan.branches.map(({x,y,z}) => `${x},${y},${z}`));
    const leafKeys = new Set(plan.leaves.map(({x,y,z}) => `${x},${y},${z}`));
    assert.equal(plan.treeId, treeId);
    assert.equal(plan.branches.length, legacy.trunk.length + legacy.branches.reduce((sum, endpoint) => sum + Math.max(Math.abs(endpoint.x), Math.abs(endpoint.z)), 0));
    assert.equal(plan.leaves.length, legacy.leaves.filter(({x,y,z}) => !branchKeys.has(`${x},${y},${z}`)).length);
    assert.ok(plan.branches.every(branch => branch.type === "tfc:fruit_tree_branch" && branch.treeId === treeId && branch.treeSpecies === treeId));
    assert.ok(plan.branches.every(branch => branch.branchStage === Math.min(3, Math.abs(branch.x) + Math.abs(branch.z))), treeId + " branch stage follows Manhattan distance from trunk");
    assert.ok(plan.branches.filter(branch => branch.x === 0 && branch.z === 0).every(branch => branch.branchStage === 0), treeId + " trunk remains stage zero");
    assert.ok(plan.branches.filter(branch => Math.abs(branch.x) + Math.abs(branch.z) === 1).every(branch => branch.branchStage === 1), treeId + " first lateral branch layer is stage one");
    assert.ok(plan.branches.filter(branch => Math.abs(branch.x) + Math.abs(branch.z) === 2).every(branch => branch.branchStage === 2), treeId + " second lateral branch layer is stage two");
    assert.ok(plan.leaves.every(leaf => leaf.type === `tfc:plant/${treeId}_leaves`));
    assert.equal(branchKeys.size, plan.branches.length);
    assert.ok([...branchKeys].every(key => !leafKeys.has(key)), treeId + " leaves do not overlap branches");
    assert.ok(Object.isFrozen(plan) && Object.isFrozen(plan.branches) && Object.isFrozen(plan.leaves));
    for (const endpoint of legacy.branches) {
      const dx = Math.sign(endpoint.x), dz = Math.sign(endpoint.z);
      const distance = Math.max(Math.abs(endpoint.x), Math.abs(endpoint.z));
      for (let step = 1; step <= distance; step++) {
        assert.ok(branchKeys.has(`${dx * step},${endpoint.y},${dz * step}`), treeId + " connected arm at layer " + endpoint.y);
      }
    }
    for (const leaf of plan.leaves) {
      assert.ok(offsets.some(([dx,dy,dz]) => branchKeys.has(`${leaf.x+dx},${leaf.y+dy},${leaf.z+dz}`)), treeId + " leaf has adjacent branch");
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


test("only lateral terminal branches below stage three are growing tips", () => {
  for (const treeId of trees) {
    const plan = getFruitTreeBranchPlacementPlan(treeId);
    const keys = new Set(plan.branches.map(({x,y,z}) => `${x},${y},${z}`));
    for (const branch of plan.branches) {
      const stage = branch.branchStage;
      const outwardX = Math.sign(branch.x), outwardZ = Math.sign(branch.z);
      const hasOutward = (outwardX !== 0 || outwardZ !== 0) &&
        keys.has(`${branch.x+outwardX},${branch.y},${branch.z+outwardZ}`);
      const hasAbove = keys.has(`${branch.x},${branch.y+1},${branch.z}`);
      const expected = stage > 0 && stage < 3 && !hasOutward && !hasAbove ? "growing_tip" : "body";
      assert.equal(branch.branchRole, expected, treeId + " " + branch.x + "," + branch.y + "," + branch.z);
    }
    assert.ok(plan.branches.filter(branch => branch.branchRole === "growing_tip").length >= 4, treeId + " exposes terminal branch tips");
    assert.ok(plan.branches.filter(branch => branch.branchStage === 0).every(branch => branch.branchRole === "body"));
    assert.ok(plan.branches.filter(branch => branch.branchStage === 3).every(branch => branch.branchRole === "body"));
  }
});
