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

test("old-age cutoff allows production through its final day and blocks it afterward", () => {
  const dairyOptions = {
    requiredFamiliarity: 15, cooldownDays: 1, currentDay: 12,
    requiredSex: "female", minimumAgeDays: 30,
    minimumHealth: 40, maximumHunger: 60, maximumThirst: 60
  };
  const oldAt = { ...base, oldDay: 12, hasProduced: false };
  assert.equal(canProduce(oldAt, dairyOptions), true, "the recorded old-age day remains inclusive");
  assert.equal(canProduce(oldAt, { ...dairyOptions, currentDay: 13 }), false, "production stops after the old-age cutoff");
  assert.equal(canProduce({ ...oldAt, lifeStage: "old" }, dairyOptions), false, "an explicitly old animal cannot produce");
  const eggOptions = {
    currentDay: 12, cooldownDays: 1, minimumAgeDays: 30,
    minimumFamiliarity: 15, minimumHealth: 40,
    maximumHunger: 60, maximumThirst: 60
  };
  assert.equal(canLayEgg({ ...oldAt, lastEggAt: -1 }, eggOptions), true);
  assert.equal(canLayEgg({ ...oldAt, lastEggAt: -1 }, { ...eggOptions, currentDay: 13 }), false);
});
