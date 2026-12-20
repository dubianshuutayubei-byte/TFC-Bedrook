import test from "node:test";
import assert from "node:assert/strict";
import { createFruitItemDefinition, FRUIT_ITEM_TEMPLATE_DEFAULTS } from "../packs/behavior_pack/scripts/core/fruit-item-template.mjs";

test("fruit item template produces a complete Bedrock 1.26.60 item definition", () => {
  const item = createFruitItemDefinition({ name: "sample_berry", displayName: "試作ベリー" });
  assert.equal(item.format_version, "1.26.60");
  assert.equal(item["minecraft:item"].description.identifier, "tfc:food/sample_berry");
  assert.equal(item["minecraft:item"].components["minecraft:icon"], "tfc_sample_berry");
  assert.deepEqual(item["minecraft:item"].components["tfc:consume_food"], {
    itemId: "tfc:food/sample_berry", hydration: 0, category: "fruit", nutrition: 12
  });
});

test("fruit item template accepts species-specific food values", () => {
  const item = createFruitItemDefinition({
    name: "juicy_fruit", displayName: "果汁の多い果実",
    nutrition: 5, saturationModifier: 0.6, hydration: 8, foodNutrition: 15
  })["minecraft:item"].components;
  assert.deepEqual(item["minecraft:food"], { nutrition: 5, saturation_modifier: 0.6 });
  assert.deepEqual(item["tfc:consume_food"], {
    itemId: "tfc:food/juicy_fruit", hydration: 8, category: "fruit", nutrition: 15
  });
});

test("fruit item template allows an explicit identifier and icon", () => {
  const item = createFruitItemDefinition({
    name: "test_fruit", displayName: "試験果実",
    identifier: "tfc:food/test_fruit", icon: "tfc_test_fruit"
  });
  assert.equal(item["minecraft:item"].description.identifier, "tfc:food/test_fruit");
  assert.equal(item["minecraft:item"].components["minecraft:icon"], "tfc_test_fruit");
});

test("fruit item template rejects invalid identifiers and out-of-range values", () => {
  assert.throws(() => createFruitItemDefinition({ name: "bad", displayName: "不正", identifier: "minecraft:apple" }), /identifier/);
  assert.throws(() => createFruitItemDefinition({ name: "bad", displayName: "不正", hydration: 101 }), /hydration/);
  assert.throws(() => createFruitItemDefinition({ name: "bad", displayName: "不正", nutrition: 21 }), /nutrition/);
  assert.throws(() => createFruitItemDefinition({ name: "", displayName: "不正" }), /name/);
});

test("template defaults are stable and immutable", () => {
  assert.equal(FRUIT_ITEM_TEMPLATE_DEFAULTS.maxStackSize, 64);
  assert.equal(FRUIT_ITEM_TEMPLATE_DEFAULTS.foodNutrition, 12);
  assert.equal(Object.isFrozen(FRUIT_ITEM_TEMPLATE_DEFAULTS), true);
});
