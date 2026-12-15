import test from "node:test";
import assert from "node:assert/strict";
import { getFruitTreeStructureLayout } from "../packs/behavior_pack/scripts/core/fruit-tree-structure.mjs";

const TREE_IDS = ["cherry", "green_apple", "lemon", "olive", "orange", "peach", "plum", "red_apple"];
const key = ({ x, y, z }) => x + "," + y + "," + z;

test("all eight fruit tree layouts have unique integer log and leaf positions", () => {
  assert.equal(new Set(TREE_IDS).size, 8);
  for (const treeId of TREE_IDS) {
    const layout = getFruitTreeStructureLayout(treeId);
    assert.ok(Array.isArray(layout.trunk) && layout.trunk.length >= 2, treeId + " trunk");
    assert.ok(Array.isArray(layout.branches) && layout.branches.length >= 1, treeId + " branches");
    assert.ok(Array.isArray(layout.leaves) && layout.leaves.length >= 1, treeId + " leaves");

    const logs = [...layout.trunk, ...layout.branches];
    for (const [kind, positions] of [["logs", logs], ["leaves", layout.leaves]]) {
      for (const position of positions) {
        for (const axis of ["x", "y", "z"]) {
          assert.ok(Number.isInteger(position[axis]), treeId + " " + kind + " " + axis);
        }
      }
    }

    const logKeys = logs.map(key);
    const leafKeys = layout.leaves.map(key);
    assert.equal(new Set(logKeys).size, logKeys.length, treeId + " duplicate log/branch coordinate");
    assert.equal(new Set(leafKeys).size, leafKeys.length, treeId + " duplicate leaf coordinate");
    const occupiedByLogs = new Set(logKeys);
    for (const leafKey of leafKeys) {
      assert.equal(occupiedByLogs.has(leafKey), false, treeId + " leaf overlaps log/branch at " + leafKey);
    }
    assert.ok(logKeys.includes("0,0,0"), treeId + " trunk base must occupy sapling position");
    assert.ok(logKeys.includes("0,3,0"), treeId + " trunk must connect into upper canopy");
  }
});

test("unknown fruit tree species fail closed instead of returning an empty layout", () => {
  assert.throws(() => getFruitTreeStructureLayout("not_a_fruit_tree"), RangeError);
});
