import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

const root = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const itemDir = join(root, "packs/behavior_pack/items");
const atlas = JSON.parse(readFileSync(join(root, "packs/resource_pack/textures/item_texture.json"), "utf8")).texture_data;
const items = new Map();
for (const file of readdirSync(itemDir).filter(name => name.endsWith(".json"))) {
  const definition = JSON.parse(readFileSync(join(itemDir, file), "utf8"));
  const description = definition["minecraft:item"]?.description;
  if (description?.identifier) items.set(description.identifier, definition["minecraft:item"]);
}

test("all 29 crop seed and harvest identifiers resolve to registered Bedrock items", () => {
  assert.equal(Object.keys(CROP_PROFILES).length, 29);
  const missing = [];
  for (const [crop, profile] of Object.entries(CROP_PROFILES)) {
    for (const [role, identifier] of [["seed", profile.seed], ["harvest", profile.harvest]]) {
      if (!items.has(identifier)) missing.push(crop + " " + role + " -> " + identifier);
    }
  }
  assert.deepEqual(missing, []);
});

test("every crop seed and harvest item has a registered item-atlas icon", () => {
  const missing = [];
  for (const [crop, profile] of Object.entries(CROP_PROFILES)) {
    for (const identifier of new Set([profile.seed, profile.harvest])) {
      const item = items.get(identifier);
      if (!item) continue;
      const icon = item.components?.["minecraft:icon"];
      const key = typeof icon === "string" ? icon : icon?.textures?.default ?? icon?.texture;
      if (!key || !Object.hasOwn(atlas, key)) missing.push(crop + " -> " + identifier + " (" + String(key) + ")");
    }
  }
  assert.deepEqual(missing, []);
});

test("the generic wheat seed item remains craftable from vanilla wheat seeds", () => {
  const recipe = JSON.parse(readFileSync(join(root, "packs/behavior_pack/recipes/crop_seed.json"), "utf8"));
  const definition = recipe["minecraft:recipe_shapeless"];
  assert.equal(definition.description.identifier, "tfc:crop_seed");
  assert.deepEqual(definition.ingredients, [{ item: "minecraft:wheat_seeds" }]);
  assert.equal(definition.result.item, "tfc:crop_seed");
});
