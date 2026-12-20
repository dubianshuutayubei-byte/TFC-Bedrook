import test from "node:test";
import assert from "node:assert/strict";
import { createFruitFreshnessProfile, upsertFruitFreshnessProfile } from "../packs/behavior_pack/scripts/core/fruit-freshness-template.mjs";
import { validateFoodDatabase, createFoodFromProfile } from "../packs/behavior_pack/scripts/core/food-service.mjs";

test("fruit freshness template creates a profile compatible with the canonical food database", () => {
  const profile = createFruitFreshnessProfile({
    name: "sample_berry", displayName: "試作ベリー", baseDecayPerHour: 0.04
  });
  assert.deepEqual(profile, {
    id: "food/sample_berry",
    displayName: "試作ベリー",
    nutrition: { fruit: 12 },
    hydration: 5,
    baseDecayPerHour: 0.04,
    cooked: false
  });
  assert.deepEqual(validateFoodDatabase({ foods: [profile] }), { foodCount: 1 });
  assert.equal(createFoodFromProfile(profile).nutrition.fruit, 12);
});

test("fruit freshness template supports species-specific hydration, nutrition and preservation", () => {
  const profile = createFruitFreshnessProfile({
    name: "dried_sample", displayName: "干し試作果実",
    nutritionAmount: 16, hydration: 2, baseDecayPerHour: 0.012, preservation: "dried"
  });
  assert.equal(profile.nutrition.fruit, 16);
  assert.equal(profile.hydration, 2);
  assert.equal(profile.preservation, "dried");
  assert.equal(profile.cooked, false);
  assert.deepEqual(validateFoodDatabase({ foods: [profile] }), { foodCount: 1 });
});

test("fruit freshness profile upsert does not mutate the original database or duplicate IDs", () => {
  const database = { schemaVersion: 1, foods: [
    { id: "food/sample", displayName: "旧データ", nutrition: { fruit: 1 }, hydration: 0, baseDecayPerHour: 0.1 }
  ] };
  const next = upsertFruitFreshnessProfile(database, {
    name: "sample", displayName: "更新データ", baseDecayPerHour: 0.05
  });
  assert.equal(database.foods[0].displayName, "旧データ");
  assert.equal(next.foods.length, 1);
  assert.equal(next.foods[0].displayName, "更新データ");
  assert.deepEqual(validateFoodDatabase(next), { foodCount: 1 });
});

test("fruit freshness template rejects missing decay rate and invalid values", () => {
  assert.throws(() => createFruitFreshnessProfile({ name: "missing", displayName: "欠落" }), /baseDecayPerHour/);
  assert.throws(() => createFruitFreshnessProfile({ name: "bad-name", displayName: "不正", baseDecayPerHour: 0.1 }), /snake_case/);
  assert.throws(() => createFruitFreshnessProfile({ name: "bad", displayName: "不正", baseDecayPerHour: -1 }), /baseDecayPerHour/);
  assert.throws(() => createFruitFreshnessProfile({ name: "bad", displayName: "不正", baseDecayPerHour: 0.1, hydration: 101 }), /hydration/);
  assert.throws(() => createFruitFreshnessProfile({ name: "bad", displayName: "不正", baseDecayPerHour: 0.1, preservation: "magic" }), /preservation/);
  assert.equal(createFruitFreshnessProfile({ name: "cooked_sample", displayName: "加熱果実", baseDecayPerHour: 0.03, preservation: "cooked" }).cooked, true);
});
