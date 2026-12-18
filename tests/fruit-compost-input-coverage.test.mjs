import test from "node:test";
import assert from "node:assert/strict";
import { FRUIT_PLANT_PROFILES } from "../packs/behavior_pack/scripts/core/fruit-plant-profiles.mjs";
import { classifyCompostInput } from "../packs/behavior_pack/scripts/core/composter-service.mjs";

test("every registered fruit-tree and berry harvest is a high-value green compost input", () => {
  const products = new Set();
  for (const [plantId, profile] of Object.entries(FRUIT_PLANT_PROFILES)) {
    assert.ok(profile.product.startsWith("tfc:food/"), plantId + " has a canonical TFC food product");
    assert.equal(products.has(profile.product), false, plantId + " harvest product is unique");
    products.add(profile.product);
    assert.deepEqual(
      classifyCompostInput(profile.product),
      { type: "green", amount: 4 },
      plantId + " harvest should contribute four green units"
    );
  }
  assert.equal(products.size, 20, "all twenty fruit plants are covered");
});

test("spoiled fruit harvests contribute half the normal high-green amount", () => {
  for (const [plantId, profile] of Object.entries(FRUIT_PLANT_PROFILES)) {
    assert.deepEqual(
      classifyCompostInput(profile.product, { itemRotten: true }),
      { type: "green", amount: 2 },
      plantId + " spoiled harvest should contribute two green units"
    );
  }
});
