import { TFC_ADVANCEMENTS } from "./tfc-advancement-catalog.mjs";

export const ACHIEVEMENTS = TFC_ADVANCEMENTS;
const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map(({ id }) => id));
const MAX_RECORDS = ACHIEVEMENTS.length;

export function createAchievementState(value = {}) {
  const unlocked = Array.isArray(value?.unlocked) ? value.unlocked : [];
  const normalized = [];
  const seen = new Set();
  for (const entry of unlocked) {
    if (!entry || typeof entry.id !== "string") continue;
    // The former pottery milestone used the same successful unfired-pottery event as TFC's knap_clay advancement.
    const id = entry.id === "first_pottery" ? "story.knap_clay" : entry.id;
    if (!ACHIEVEMENT_IDS.has(id) || seen.has(id)) continue;
    const tick = Number(entry.tick);
    normalized.push({ id, tick: Number.isFinite(tick) && tick >= 0 ? Math.floor(tick) : 0 });
    seen.add(id);
  }
  return { version: 2, unlocked: normalized.slice(0, MAX_RECORDS) };
}

export function unlockAchievement(state, id, tick = 0) {
  const next = createAchievementState(state);
  if (!ACHIEVEMENT_IDS.has(id) || next.unlocked.some((entry) => entry.id === id)) {
    return { state: next, unlocked: false };
  }
  const safeTick = Number.isFinite(Number(tick)) && Number(tick) >= 0 ? Math.floor(Number(tick)) : 0;
  next.unlocked.push({ id, tick: safeTick });
  return { state: next, unlocked: true };
}

export function serializeAchievementState(state) {
  return JSON.stringify(createAchievementState(state));
}

export function deserializeAchievementState(serialized) {
  try {
    return createAchievementState(JSON.parse(serialized));
  } catch {
    return createAchievementState();
  }
}

export function getAchievementSummary(state) {
  const normalized = createAchievementState(state);
  const unlocked = new Set(normalized.unlocked.map(({ id }) => id));
  const entries = ACHIEVEMENTS.filter((achievement) => achievement.visible !== false);
  const visibleUnlocked = entries.filter(({ id }) => unlocked.has(id)).length;
  return {
    total: entries.length,
    unlocked: visibleUnlocked,
    locked: entries.length - visibleUnlocked,
    entries: entries.map((achievement) => ({
      ...achievement,
      unlocked: unlocked.has(achievement.id),
      tick: normalized.unlocked.find((entry) => entry.id === achievement.id)?.tick ?? null
    }))
  };
}
