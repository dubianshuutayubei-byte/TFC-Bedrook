import test from "node:test";
import assert from "node:assert/strict";
import { canLayEgg, canProduce } from "../packs/behavior_pack/scripts/core/fauna-service.mjs";

const base = {
  species: "cow", sex: "female", ageDays: 30, familiarity: 50,
  health: 40, hunger: 60, thirst: 60, lifeStage: "adult",
  lastProductAt: 0, lastEggAt: -1, isAlive: true
};

test("dairy production accepts exact health, hunger and thirst boundaries", () => {
  assert.equal(canProduce(base, {
    requiredFamiliarity: 15, cooldownDays: 1, currentDay: 2,
    requiredSex: "female", minimumAgeDays: 30,
    minimumHealth: 40, maximumHunger: 60, maximumThirst: 60
  }), true);
});

test("dairy production rejects health below minimum and hunger or thirst above maximum", () => {
  const options = {
    requiredFamiliarity: 15, cooldownDays: 1, currentDay: 2,
    requiredSex: "female", minimumAgeDays: 30,
    minimumHealth: 40, maximumHunger: 60, maximumThirst: 60
  };
  for (const patch of [{ health: 39 }, { hunger: 61 }, { thirst: 61 }]) {
    assert.equal(canProduce({ ...base, ...patch }, options), false, JSON.stringify(patch));
  }
});

test("egg laying honors its configured health, hunger and thirst thresholds", () => {
  const options = {
    currentDay: 2, cooldownDays: 1, minimumAgeDays: 30,
    minimumFamiliarity: 15, minimumHealth: 40,
    maximumHunger: 60, maximumThirst: 60
  };
  assert.equal(canLayEgg({ ...base, lastEggAt: -1 }, options), true);
  for (const patch of [{ health: 39 }, { hunger: 61 }, { thirst: 61 }]) {
    assert.equal(canLayEgg({ ...base, ...patch, lastEggAt: -1 }, options), false, JSON.stringify(patch));
  }
});

test("zero-health animals cannot produce even when no positive health threshold is configured", () => {
  assert.equal(canProduce({ ...base, health: 0 }, { currentDay: 2 }), false);
});
