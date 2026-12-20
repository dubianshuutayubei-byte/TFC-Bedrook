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
