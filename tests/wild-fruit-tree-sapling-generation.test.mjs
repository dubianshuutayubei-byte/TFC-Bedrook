import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const trees = ["cherry", "green_apple", "lemon", "olive", "orange", "peach", "plum", "red_apple"];

test("wild fruit sapling features target the registered sapling blocks", () => {
  for (const tree of trees) {
    const block = read(`../packs/behavior_pack/blocks/plant_${tree}_sapling.json`);
    const feature = read(`../packs/behavior_pack/features/wild_${tree}_sapling_single_feature.json`)["minecraft:single_block_feature"];
    assert.equal(feature.places_block, block["minecraft:block"].description.identifier);
    assert.equal(feature.enforce_survivability_rules, true);
    assert.equal(feature.enforce_placement_rules, true);
  }
});

test("wild fruit sapling rules use the vegetation biome tag", () => {
  for (const tree of trees) {
    const rule = read(`../packs/behavior_pack/feature_rules/wild_${tree}_sapling_rule.json`)["minecraft:feature_rules"];
    assert.equal(rule.conditions.placement_pass, "surface_pass");
    assert.equal(rule.conditions["minecraft:biome_filter"][0].value, `tfc_wild_${tree}`);
    assert.equal(rule.distribution.scatter_chance.denominator, 50);
  }
});


test("all eight mature fruit-tree layouts are bounded, collision-free, and species-distinct", async () => {
  const { getFruitTreeStructureLayout } = await import("../packs/behavior_pack/scripts/core/fruit-tree-structure.mjs");
  const signatures = new Set();

  for (const tree of trees) {
    const layout = getFruitTreeStructureLayout(tree);
    assert.equal(layout.trunk.length, 6, tree + " trunk height reaches the upper canopy");
    assert.equal(layout.branches.length, 12, tree + " branch arms support three canopy layers");

    const logKeys = new Set([...layout.trunk, ...layout.branches].map(p => [p.x, p.y, p.z].join(",")));
    const leafKeys = layout.leaves.map(p => [p.x, p.y, p.z].join(","));
    assert.equal(new Set(leafKeys).size, leafKeys.length, tree + " duplicate leaves");
    for (const key of leafKeys) assert.equal(logKeys.has(key), false, tree + " leaf overlaps log or branch");

    const all = [...logKeys, ...leafKeys].map(key => key.split(",").map(Number));
    for (const [x, y, z] of all) {
      assert.ok(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(z), tree + " integer coordinates");
      assert.ok(Math.abs(x) <= 2 && Math.abs(z) <= 2 && y >= 0 && y <= 6, tree + " bounded tree footprint");
    }
    assert.ok(layout.leaves.length >= 5, tree + " canopy exists");
    signatures.add(JSON.stringify(layout));
  }
  assert.ok(signatures.size >= 4, "species groups retain visibly distinct canopy layouts");
});

test("all eight fruit-tree canopy blocks are registered to the matching harvest lifecycle", () => {
  const runtime = fs.readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url), "utf8");
  const mappings = {
    cherry: ["minecraft:cherry_log", "tfc:plant/cherry_leaves"],
    green_apple: ["minecraft:oak_log", "tfc:plant/green_apple_leaves"],
    lemon: ["minecraft:jungle_log", "tfc:plant/lemon_leaves"],
    olive: ["minecraft:acacia_log", "tfc:plant/olive_leaves"],
    orange: ["minecraft:jungle_log", "tfc:plant/orange_leaves"],
    peach: ["minecraft:birch_log", "tfc:plant/peach_leaves"],
    plum: ["minecraft:dark_oak_log", "tfc:plant/plum_leaves"],
    red_apple: ["minecraft:oak_log", "tfc:plant/red_apple_leaves"],
  };

  for (const [tree, [logId, leafId]] of Object.entries(mappings)) {
    assert.ok(runtime.includes(tree + ':[ "' + logId + '", "' + leafId + '" ]')
      || runtime.includes(tree + ':[ "' + logId + '","' + leafId + '"')
      || runtime.includes(tree + ':["' + logId + '","' + leafId + '"]'), tree + " wood mapping");
    const leaf = JSON.parse(fs.readFileSync(new URL("../packs/behavior_pack/blocks/plant_" + tree + "_leaves.json", import.meta.url), "utf8"))["minecraft:block"];
    assert.equal(leaf.description.identifier, leafId, tree + " leaf identifier");
    assert.equal(leaf.components["tfc:fruit_plant"].plantId, tree, tree + " fruit lifecycle binding");
    assert.equal(leaf.components["minecraft:collision_box"], false, tree + " walk-through canopy");
    assert.equal(leaf.components["minecraft:tick"].looping, true, tree + " recurring fruit lifecycle");
  }
  assert.ok(runtime.includes("function growFruitTreeStructure(block,treeId)"));
  assert.ok(runtime.includes("if(growFruitTreeBranchStructure(block,treeId))writeWorldState(key,null)"));
});
