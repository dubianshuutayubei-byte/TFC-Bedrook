import test from "node:test";
import assert from "node:assert/strict";
import { createFruitPlantState, advanceFruitPlantState, harvestFruitPlant, validateFruitPlantState } from "../packs/behavior_pack/scripts/core/fruit-plant-service.mjs";

test("fruit plant state initializes against the 96-day TFC calendar", () => {
  const state = createFruitPlantState("cherry", { day: 40 });
  assert.equal(state.lifecycle, "fruiting");
  assert.equal(state.lastProcessedDay, 40);
  assert.equal(validateFruitPlantState(state), true);
});

test("seasonal transitions are deterministic and dormant plants clear fruit", () => {
  const initial = createFruitPlantState("cherry", { day: 40, fruitCount: 2 });
  const dormant = advanceFruitPlantState(initial, 48);
  assert.equal(dormant.ok, true);
  assert.equal(dormant.state.lifecycle, "dormant");
  assert.equal(dormant.state.fruitCount, 0);
});

test("harvest requires the fruiting season and available fruit", () => {
  const ripe = createFruitPlantState("cherry", { day: 40, fruitCount: 3 });
  const harvested = harvestFruitPlant(ripe, 40, 2);
  assert.equal(harvested.ok, true);
  assert.equal(harvested.harvested, 2);
  assert.equal(harvested.state.fruitCount, 1);
  assert.equal(harvestFruitPlant(ripe, 48).reason, "not_ripe");
});

test("invalid time, reversed time, and invalid plants fail closed", () => {
  const state = createFruitPlantState("banana", { day: 20 });
  assert.equal(advanceFruitPlantState(state, 19).reason, "time_reversed");
  assert.equal(advanceFruitPlantState(state, NaN).reason, "invalid_day");
  assert.equal(createFruitPlantState("not_a_tfc_plant"), null);
});
