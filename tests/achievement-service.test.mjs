import test from "node:test";
import assert from "node:assert/strict";
import {
  ACHIEVEMENTS,
  createAchievementState,
  unlockAchievement,
  serializeAchievementState,
  deserializeAchievementState,
  getAchievementSummary
} from "../packs/behavior_pack/scripts/core/achievement-service.mjs";

test("achievement catalog has unique stable IDs", () => {
  const ids = ACHIEVEMENTS.map(({ id }) => id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.length, 9);
  assert.ok(ACHIEVEMENTS.every(({ id, title, description, category }) => id && title && description && category));
});

test("unlock records a known achievement once", () => {
  const first = unlockAchievement(createAchievementState(), "first_ore", 123);
  assert.equal(first.unlocked, true);
  assert.deepEqual(first.state.unlocked, [{ id: "first_ore", tick: 123 }]);
  const duplicate = unlockAchievement(first.state, "first_ore", 456);
  assert.equal(duplicate.unlocked, false);
  assert.deepEqual(duplicate.state.unlocked, first.state.unlocked);
});

test("unknown IDs and invalid timestamps are safely normalized", () => {
  const result = unlockAchievement({ unlocked: [{ id: "not_real", tick: 4 }] }, "not_real", -1);
  assert.equal(result.unlocked, false);
  const valid = unlockAchievement({}, "first_crop", -1);
  assert.deepEqual(valid.state.unlocked, [{ id: "first_crop", tick: 0 }]);
});

test("state serialization round-trips and malformed data resets safely", () => {
  const state = unlockAchievement({}, "first_farmland", 900).state;
  assert.deepEqual(deserializeAchievementState(serializeAchievementState(state)), state);
  assert.deepEqual(deserializeAchievementState("{broken"), { version: 1, unlocked: [] });
});

test("summary lists locked and unlocked achievements in catalog order", () => {
  const state = unlockAchievement({}, "first_crop", 50).state;
  const summary = getAchievementSummary(state);
  assert.equal(summary.total, ACHIEVEMENTS.length);
  assert.equal(summary.unlocked, 1);
  assert.equal(summary.locked, ACHIEVEMENTS.length - 1);
  assert.equal(summary.entries.find(({ id }) => id === "first_crop").unlocked, true);
  assert.equal(summary.entries.find(({ id }) => id === "first_ore").unlocked, false);
});

test("duplicate and malformed saved entries are removed", () => {
  const state = createAchievementState({ unlocked: [
    { id: "first_ore", tick: 2 },
    { id: "first_ore", tick: 3 },
    null,
    { id: "unknown", tick: 4 },
    { id: "first_crop", tick: "bad" }
  ] });
  assert.deepEqual(state.unlocked, [
    { id: "first_ore", tick: 2 },
    { id: "first_crop", tick: 0 }
  ]);
});

test("progress remains compatible when new achievement IDs are added", () => {
  const oldSave = { version: 1, unlocked: [{ id: "first_ore", tick: 12 }] };
  const next = unlockAchievement(oldSave, "first_stone_shard", 18);
  assert.equal(next.unlocked, true);
  assert.deepEqual(next.state.unlocked, [
    { id: "first_ore", tick: 12 },
    { id: "first_stone_shard", tick: 18 }
  ]);
});

test("summary progress is complete and ordered by the catalog", () => {
  const state = ["first_ore", "first_copper", "first_bronze"].reduce(
    (current, id, index) => unlockAchievement(current, id, index + 1).state,
    createAchievementState()
  );
  const summary = getAchievementSummary(state);
  assert.equal(summary.total, 9);
  assert.equal(summary.unlocked, 3);
  assert.equal(summary.locked, 6);
  assert.deepEqual(summary.entries.map(({ id }) => id), ACHIEVEMENTS.map(({ id }) => id));
});
