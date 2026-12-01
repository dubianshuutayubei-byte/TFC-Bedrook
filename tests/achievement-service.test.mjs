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

test("catalog matches the official TFC 1.21.x advancement set", () => {
  const ids = ACHIEVEMENTS.map(({ id }) => id);
  assert.equal(ids.length, 115);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(ids.filter((id) => id.endsWith(".root")).length, 2);
  assert.equal(ACHIEVEMENTS.filter(({ visible }) => visible !== false).length, 113);
  assert.ok(ACHIEVEMENTS.every(({ id, title, description, category, trigger, sourceRule }) => id && title && description && category && trigger && sourceRule));
});

test("every advancement parent points to an existing advancement in its tree", () => {
  const ids = new Set(ACHIEVEMENTS.map(({ id }) => id));
  assert.ok(ACHIEVEMENTS.every(({ parent }) => parent === null || ids.has(parent)));
});

test("official advancement unlocks once and rejects custom non-TFC IDs", () => {
  const first = unlockAchievement(createAchievementState(), "story.knap_clay", 123);
  assert.equal(first.unlocked, true);
  assert.deepEqual(first.state.unlocked, [{ id: "story.knap_clay", tick: 123 }]);
  const duplicate = unlockAchievement(first.state, "story.knap_clay", 456);
  assert.equal(duplicate.unlocked, false);
  assert.deepEqual(duplicate.state.unlocked, first.state.unlocked);
  assert.equal(unlockAchievement(first.state, "first_pottery", 500).unlocked, false);
});

test("unknown IDs and invalid timestamps are safely normalized", () => {
  const result = unlockAchievement({ unlocked: [{ id: "not_real", tick: 4 }] }, "not_real", -1);
  assert.equal(result.unlocked, false);
  const valid = unlockAchievement({}, "world.seeds", -1);
  assert.deepEqual(valid.state.unlocked, [{ id: "world.seeds", tick: 0 }]);
});

test("state serialization round-trips and malformed data resets safely", () => {
  const state = unlockAchievement({}, "world.familiarity", 900).state;
  assert.deepEqual(deserializeAchievementState(serializeAchievementState(state)), state);
  assert.deepEqual(deserializeAchievementState("{broken"), { version: 2, unlocked: [] });
});

test("summary exposes the 113 player-facing advancements in official tree order", () => {
  const state = unlockAchievement({}, "story.knap_clay", 50).state;
  const summary = getAchievementSummary(state);
  assert.equal(summary.total, 113);
  assert.equal(summary.entries.length, 113);
  assert.equal(summary.unlocked, 1);
  assert.equal(summary.locked, 112);
  assert.equal(summary.entries.find(({ id }) => id === "story.knap_clay").unlocked, true);
  assert.equal(summary.entries.some(({ id }) => id === "story.root" || id === "world.root"), false);
});

test("duplicate and malformed saved entries are removed", () => {
  const state = createAchievementState({ unlocked: [
    { id: "story.knap_clay", tick: 2 },
    { id: "story.knap_clay", tick: 3 },
    null,
    { id: "unknown", tick: 4 },
    { id: "world.seeds", tick: "bad" }
  ] });
  assert.deepEqual(state.unlocked, [
    { id: "story.knap_clay", tick: 2 },
    { id: "world.seeds", tick: 0 }
  ]);
});

test("only legacy pottery progress with an equivalent official criterion is migrated", () => {
  const oldSave = { version: 1, unlocked: [{ id: "first_ore", tick: 12 }, { id: "first_pottery", tick: 15 }] };
  const normalized = createAchievementState(oldSave);
  assert.deepEqual(normalized.unlocked, [{ id: "story.knap_clay", tick: 15 }]);
  const next = unlockAchievement(oldSave, "world.seeds", 18);
  assert.equal(next.unlocked, true);
  assert.deepEqual(next.state.unlocked, [
    { id: "story.knap_clay", tick: 15 },
    { id: "world.seeds", tick: 18 }
  ]);
});
