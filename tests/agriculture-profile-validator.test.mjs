import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createAgricultureDraft, createAgricultureTestSource, findDuplicateAgricultureIds, validateAgricultureProfile } from "../tools/workbench/agriculture-profile-validator.mjs";

test("validates crop profiles using the canonical data fields", () => {
  const data = {
    wheat: {
      minTemperatureC: -7, maxTemperatureC: 22, minHydration: 15, maxHydration: 85,
      nutrientDemand: { nitrogen: 100 },
      nutrientEffects: { nitrogen: -1, phosphorus: 0.3, potassium: 0.3 },
      seed: "tfc:crop_seed", harvest: "tfc:grain", category: "cereal"
    }
  };
  assert.deepEqual(validateAgricultureProfile("crop", data), []);
  data.wheat.maxHydration = 120;
  assert.ok(validateAgricultureProfile("crop", data).some(error => error.includes("hydration")));
});

test("validates fertilizer schema, all three nutrients, and duplicate IDs", () => {
  const data = {
    schemaVersion: 1,
    fertilizers: [
      { id: "tfc:compost", name: "堆肥", nutrients: { nitrogen: 20, phosphorus: 0, potassium: 20 }, source: "コンポスター" }
    ]
  };
  assert.deepEqual(validateAgricultureProfile("fertilizer", data), []);
  data.fertilizers.push({ ...data.fertilizers[0] });
  const errors = validateAgricultureProfile("fertilizer", data);
  assert.ok(errors.some(error => error.includes("duplicated")));
});

test("validates fruit lifecycle length and special plant requirements", () => {
  const lifecycle = ["dormant", "healthy", "healthy", "flowering", "flowering", "fruiting", "dormant", "dormant", "dormant", "dormant", "dormant", "dormant"];
  const data = {
    cherry: { kind: "fruit_tree", product: "tfc:food/cherry", growthDays: 8, lifecycle },
    banana: { kind: "banana_plant", product: "tfc:food/banana", harvestYield: 3, lifecycle }
  };
  assert.deepEqual(validateAgricultureProfile("fruit", data), []);
  data.banana.lifecycle.pop();
  const errors = validateAgricultureProfile("fruit", data);
  assert.ok(errors.some(error => error.includes("12 valid monthly stages")));
});

test("creates intentionally incomplete drafts for all three agriculture types", () => {
  const crop = createAgricultureDraft("crop", "sweet-corn");
  assert.ok(crop.sweet_corn);
  assert.equal(crop.sweet_corn.minTemperatureC, null);
  const fertilizer = createAgricultureDraft("fertilizer", "bone-meal");
  assert.equal(fertilizer.fertilizers[0].id, "tfc:bone_meal");
  const fruit = createAgricultureDraft("fruit", "red-apple");
  assert.equal(fruit.red_apple.lifecycle.length, 12);
  assert.deepEqual(validateAgricultureProfile("fruit", fruit).filter(error => error.includes("product")), []);
});

test("rejects invalid root data and unknown kinds", () => {
  assert.ok(validateAgricultureProfile("crop", []).length > 0);
  assert.ok(validateAgricultureProfile("unknown", {}).length > 0);
  assert.throws(() => createAgricultureDraft("crop", "!!!"));
});

test("validates the complete canonical agriculture catalogues", async () => {
  const readJson = async relative => JSON.parse(await readFile(new URL(relative, import.meta.url), "utf8"));
  const crops = await readJson("../packs/behavior_pack/data/crops.json");
  const fertilizers = await readJson("../packs/behavior_pack/data/fertilizer-profiles.json");
  const fruits = await readJson("../packs/behavior_pack/data/fruit-plants.json");
  assert.equal(Object.keys(crops).length, 29);
  assert.equal(fertilizers.fertilizers.length, 7);
  assert.equal(Object.keys(fruits).length, 20);
  assert.deepEqual(validateAgricultureProfile("crop", crops), []);
  assert.deepEqual(validateAgricultureProfile("fertilizer", fertilizers), []);
  assert.deepEqual(validateAgricultureProfile("fruit", fruits), []);
});

test("detects duplicate IDs against an existing catalogue", () => {
  assert.deepEqual(findDuplicateAgricultureIds("crop", { wheat: {}, barley: {} }, { wheat: {}, maize: {} }), ["wheat"]);
  assert.deepEqual(findDuplicateAgricultureIds("fertilizer", { fertilizers: [{ id: "tfc:compost" }, { id: "tfc:ash" }] }, { fertilizers: [{ id: "tfc:compost" }] }), ["tfc:compost"]);
});

test("generates a runnable Node test source for an agriculture profile", () => {
  const source = createAgricultureTestSource("fruit", { apple: { product: "tfc:food/apple" } }, "apple profile");
  assert.match(source, /node:test/);
  assert.match(source, /validateAgricultureProfile/);
  assert.match(source, /apple profile/);
  assert.match(source, /"fruit"/);
});

test("requires all soil-effect nutrients and strict namespaced item IDs", () => {
  const profile = {
    crop: {
      minTemperatureC: 0, maxTemperatureC: 20, minHydration: 10, maxHydration: 90,
      nutrientDemand: {},
      nutrientEffects: { nitrogen: -1 },
      seed: "not-a-valid-id", harvest: "tfc:harvest", category: "cereal"
    }
  };
  const errors = validateAgricultureProfile("crop", profile);
  assert.ok(errors.some(error => error.includes("nutrientEffects.phosphorus is required")));
  assert.ok(errors.some(error => error.includes("nutrientEffects.potassium is required")));
  assert.ok(errors.some(error => error.includes("seed must be a valid namespaced item ID")));
});
