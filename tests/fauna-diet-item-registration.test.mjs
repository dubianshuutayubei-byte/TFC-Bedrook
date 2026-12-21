import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { getFaunaDietItems, getFaunaDietSpecies } from "../packs/behavior_pack/scripts/core/fauna-diet-service.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const itemRoot = join(root, "packs/behavior_pack/items");
const ABSTRACT_DIET_TAGS = new Set([
  "tfc:fruit",
  "tfc:vegetable",
  "tfc:grain",
  "tfc:dried_fruit",
  "tfc:dried_vegetables"
]);

function collectItemIdentifiers(directory, identifiers = new Set()) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      collectItemIdentifiers(path, identifiers);
      continue;
    }
    if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
    const data = JSON.parse(readFileSync(path, "utf8"));
    const identifier = data?.["minecraft:item"]?.description?.identifier;
    if (typeof identifier === "string") identifiers.add(identifier);
  }
  return identifiers;
}

test("every concrete TFC livestock diet item resolves to a registered item definition", () => {
  const registered = collectItemIdentifiers(itemRoot);
  const missing = new Set();

  for (const species of getFaunaDietSpecies()) {
    for (const itemId of getFaunaDietItems(species)) {
      if (!itemId.startsWith("tfc:") || ABSTRACT_DIET_TAGS.has(itemId)) continue;
      if (!registered.has(itemId)) missing.add(itemId);
    }
  }

  assert.deepEqual([...missing].sort(), [], "Livestock diets must not reference undefined TFC item IDs");
});

test("fruit and vegetable harvest products are expanded for every species using the matching diet tag", () => {
  const fruitHarvests = [
    "tfc:food/cranberry", "tfc:food/banana", "tfc:food/blackberry", "tfc:food/raspberry",
    "tfc:food/blueberry", "tfc:food/elderberry", "tfc:food/snowberry", "tfc:food/bunchberry",
    "tfc:food/gooseberry", "tfc:food/cloudberry", "tfc:food/strawberry", "tfc:food/wintergreen_berry",
    "tfc:food/cherry", "tfc:food/green_apple", "tfc:food/lemon", "tfc:food/olive",
    "tfc:food/orange", "tfc:food/peach", "tfc:food/plum", "tfc:food/red_apple"
  ];
  const vegetableHarvests = [
    "tfc:potato", "tfc:beet", "tfc:cabbage", "tfc:carrot", "tfc:garlic", "tfc:onion",
    "tfc:squash", "tfc:tomato", "tfc:green_bell_pepper", "tfc:red_bell_pepper",
    "tfc:yellow_bell_pepper", "tfc:pumpkin", "tfc:melon"
  ];

  for (const species of getFaunaDietSpecies()) {
    const items = getFaunaDietItems(species);
    if (items.includes("tfc:fruit")) {
      for (const itemId of fruitHarvests) assert.ok(items.includes(itemId), species + " is missing " + itemId);
    }
    if (items.includes("tfc:vegetable")) {
      for (const itemId of vegetableHarvests) assert.ok(items.includes(itemId), species + " is missing " + itemId);
    }
  }
});
