import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { validateFoodDatabase } from "../packs/behavior_pack/scripts/core/food-service.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const itemDir = join(root, "packs/behavior_pack/items");
const database = JSON.parse(readFileSync(join(root, "packs/behavior_pack/data/food-profiles.json"), "utf8"));
const runtime = readFileSync(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");
const fruitIds = [
  "banana", "blackberry", "blueberry", "bunchberry", "cherry", "cloudberry",
  "cranberry", "elderberry", "gooseberry", "green_apple", "lemon", "olive",
  "orange", "peach", "plum", "raspberry", "red_apple", "snowberry",
  "strawberry", "wintergreen_berry"
];

function runtimeDecayTable() {
  const marker = "const FOOD_DECAY_PROFILES=";
  const start = runtime.indexOf(marker);
  assert.notEqual(start, -1, "runtime decay table must exist");
  const objectStart = runtime.indexOf("{", start);
  const objectEnd = runtime.indexOf("};", objectStart);
  assert.ok(objectEnd > objectStart, "runtime decay table must be closed");
  return JSON.parse(runtime.slice(objectStart, objectEnd + 1));
}

test("all 20 fruit profiles validate and map one-to-one to their edible items", () => {
  assert.equal(validateFoodDatabase(database).foodCount, database.foods.length);
  const profileById = new Map(database.foods.map(profile => [profile.id, profile]));
  const seenItems = new Set();
  for (const name of fruitIds) {
    const profileId = "food/" + name;
    const itemId = "tfc:food/" + name;
    const profile = profileById.get(profileId);
    assert.ok(profile, profileId + " profile missing");
    const itemPath = join(itemDir, name + ".json");
    const item = JSON.parse(readFileSync(itemPath, "utf8"))["minecraft:item"];
    assert.equal(item.description.identifier, itemId);
    assert.equal(item.components["tfc:consume_food"].itemId, itemId);
    assert.equal(item.components["tfc:consume_food"].category, "fruit");
    assert.equal(item.components["tfc:consume_food"].nutrition, profile.nutrition.fruit, name + " nutrition mismatch");
    assert.equal(item.components["tfc:consume_food"].hydration, profile.hydration, name + " hydration mismatch");
    assert.equal(profile.cooked, false, name + " should be an unprocessed fruit");
    assert.equal(profile.preservation ?? "none", "none", name + " should not be pre-preserved");
    assert.equal(seenItems.has(itemId), false, itemId + " duplicate");
    seenItems.add(itemId);
  }
  assert.equal(seenItems.size, 20);
});

test("all 20 fruit freshness rates match the canonical runtime decay table", () => {
  const rates = runtimeDecayTable();
  const profileById = new Map(database.foods.map(profile => [profile.id, profile]));
  for (const name of fruitIds) {
    const profile = profileById.get("food/" + name);
    assert.equal(rates["tfc:food/" + name], profile.baseDecayPerHour, name + " decay mismatch");
  }
});

test("every edible fruit item is included in the 20-species audit", () => {
  const edibleFruitFiles = readdirSync(itemDir).filter(file => {
    if (!file.endsWith(".json")) return false;
    const item = JSON.parse(readFileSync(join(itemDir, file), "utf8"))["minecraft:item"];
    return item?.description?.identifier?.startsWith("tfc:food/") &&
      item?.components?.["tfc:consume_food"]?.category === "fruit";
  });
  assert.equal(edibleFruitFiles.length, 20);
  assert.deepEqual(edibleFruitFiles.map(file => file.slice(0, -5)).sort(), [...fruitIds].sort());
});
