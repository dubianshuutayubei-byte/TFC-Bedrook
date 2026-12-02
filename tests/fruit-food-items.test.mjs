import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const root = new URL("../", import.meta.url);
const atlas = JSON.parse(readFileSync(new URL("packs/resource_pack/textures/item_texture.json", root), "utf8"));
const runtime = readFileSync(new URL("packs/behavior_pack/scripts/gameplay-runtime.js", root), "utf8");
const fruitFoods = {
  blackberry: { hunger: 4, saturation: 0.5, fruit: 0.9, water: 5, decay: 4.9 },
  blueberry: { hunger: 4, saturation: 0.5, fruit: 0.9, water: 5, decay: 4.9 },
  bunchberry: { hunger: 4, saturation: 0.5, fruit: 0.9, water: 5, decay: 4.9 },
  cloudberry: { hunger: 4, saturation: 0.5, fruit: 0.9, water: 5, decay: 4.9 },
  cranberry: { hunger: 4, saturation: 0.2, fruit: 1.0, water: 5, decay: 1.8 },
  elderberry: { hunger: 4, saturation: 0.2, fruit: 1.1, water: 5, decay: 4.9 },
  gooseberry: { hunger: 4, saturation: 0.4, fruit: 1.0, water: 5, decay: 4.9 },
  raspberry: { hunger: 4, saturation: 0.6, fruit: 0.9, water: 5, decay: 4.9 },
  snowberry: { hunger: 4, saturation: 0.3, fruit: 1.0, water: 5, decay: 4.9 },
  strawberry: { hunger: 4, saturation: 0.8, fruit: 0.8, water: 10, decay: 4.9 },
  wintergreen_berry: { hunger: 4, saturation: 0.3, fruit: 1.0, water: 5, decay: 4.9 },
  banana: { hunger: 4, saturation: 0.2, fruit: 1.0, water: 0, decay: 2.0 },
  cherry: { hunger: 4, saturation: 0.3, fruit: 1.0, water: 5, decay: 4.0 },
  green_apple: { hunger: 4, saturation: 0.6, fruit: 0.9, water: 0, decay: 2.5 },
  lemon: { hunger: 4, saturation: 0.5, fruit: 0.8, water: 5, decay: 2.0 },
  olive: { hunger: 4, saturation: 0.2, fruit: 1.0, water: 0, decay: 1.6 },
  orange: { hunger: 4, saturation: 0.7, fruit: 0.8, water: 10, decay: 2.2 },
  peach: { hunger: 4, saturation: 0.5, fruit: 1.0, water: 10, decay: 2.8 },
  plum: { hunger: 4, saturation: 0.2, fruit: 1.1, water: 5, decay: 2.8 },
  red_apple: { hunger: 4, saturation: 0.2, fruit: 0.9, water: 0, decay: 1.7 }
};

test("all official TFC fruit foods have canonical Bedrock item definitions and food values", () => {
  assert.equal(Object.keys(fruitFoods).length, 20);
  for (const [id, expected] of Object.entries(fruitFoods)) {
    const path = new URL("packs/behavior_pack/items/" + id + ".json", root);
    assert.equal(existsSync(path), true, id + " item file missing");
    const item = JSON.parse(readFileSync(path, "utf8"))["minecraft:item"];
    assert.equal(item.description.identifier, "tfc:food/" + id);
    assert.equal(item.components["tfc:consume_food"].itemId, "tfc:food/" + id);
    assert.equal(item.components["tfc:consume_food"].category, "fruit");
    assert.equal(item.components["minecraft:food"].nutrition, expected.hunger);
    assert.equal(item.components["minecraft:food"].saturation_modifier, expected.saturation);
    assert.equal(item.components["tfc:consume_food"].nutrition, Math.round(expected.fruit * 12));
    assert.equal(item.components["tfc:consume_food"].hydration, expected.water);
    assert.equal(Object.hasOwn(atlas.texture_data, "tfc_" + id), true, id + " texture atlas alias missing");
  }
});

test("fruit freshness profiles reflect the official TFC decay modifiers", () => {
  const start = runtime.indexOf("const FOOD_DECAY_PROFILES={");
  const end = runtime.indexOf("};", start);
  const section = runtime.slice(start, end);
  for (const [id, expected] of Object.entries(fruitFoods)) {
    const match = section.match(new RegExp('"tfc:food/' + id + '":([0-9.]+)'));
    assert.ok(match, id + " freshness profile missing");
    assert.ok(Math.abs(Number(match[1]) - 0.11 / expected.decay) < 0.00001, id + " decay modifier mismatch");
  }
});
