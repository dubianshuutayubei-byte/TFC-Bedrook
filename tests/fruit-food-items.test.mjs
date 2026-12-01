import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const root = new URL("../", import.meta.url);
const atlas = JSON.parse(readFileSync(new URL("packs/resource_pack/textures/item_texture.json", root), "utf8"));
const fruitIds = [
  "blackberry","blueberry","bunchberry","cloudberry","cranberry","elderberry","gooseberry","raspberry","snowberry","strawberry","wintergreen_berry",
  "banana","cherry","green_apple","lemon","olive","orange","peach","plum","red_apple"
];

test("all official TFC 1.21.x fruit and berry foods have Bedrock item definitions", () => {
  assert.equal(fruitIds.length, 20);
  for (const id of fruitIds) {
    const path = new URL("packs/behavior_pack/items/" + id + ".json", root);
    assert.equal(existsSync(path), true, id + " item file missing");
    const item = JSON.parse(readFileSync(path, "utf8"))["minecraft:item"];
    assert.equal(item.description.identifier, "tfc:food/" + id);
    assert.equal(item.components["tfc:consume_food"].itemId, "tfc:food/" + id);
    assert.equal(item.components["tfc:consume_food"].category, "fruit");
    assert.equal(item.components["minecraft:food"].nutrition > 0, true);
    assert.equal(Object.hasOwn(atlas.texture_data, "tfc_" + id), true, id + " texture atlas alias missing");
  }
});
