export const ACHIEVEMENTS = Object.freeze([
  Object.freeze({ id: "first_ore", title: "地中の恵み", description: "TFCの鉱石を初めて採掘する", category: "採掘" }),
  Object.freeze({ id: "first_farmland", title: "土を耕す者", description: "初めてTFCの耕作土を作る", category: "農業" }),
  Object.freeze({ id: "first_crop", title: "最初の収穫", description: "作物を初めて収穫する", category: "農業" }),
  Object.freeze({ id: "first_pottery", title: "土から器へ", description: "初めて陶器を成形する", category: "陶芸" }),
  Object.freeze({ id: "first_fire", title: "火の扱いを覚える", description: "初めて焚き火に燃料を入れて燃焼させる", category: "加工" }),
  Object.freeze({ id: "first_animal", title: "野生との出会い", description: "TFCの動物と初めて関わる", category: "畜産" }),
  Object.freeze({ id: "first_stone_shard", title: "石器の第一歩", description: "初めて石片を作る", category: "石器" }),
  Object.freeze({ id: "first_copper", title: "銅の時代", description: "初めて銅インゴットを冷却する", category: "金属加工" }),
  Object.freeze({ id: "first_bronze", title: "青銅の技", description: "初めて青銅の鋳造品を取り出す", category: "金属加工" })
]);

const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map(({ id }) => id));
const MAX_RECORDS = ACHIEVEMENTS.length;

export function createAchievementState(value = {}) {
  const unlocked = Array.isArray(value?.unlocked) ? value.unlocked : [];
  const normalized = [];
  const seen = new Set();
  for (const entry of unlocked) {
    if (!entry || typeof entry.id !== "string" || !ACHIEVEMENT_IDS.has(entry.id) || seen.has(entry.id)) continue;
    const tick = Number(entry.tick);
    normalized.push({ id: entry.id, tick: Number.isFinite(tick) && tick >= 0 ? Math.floor(tick) : 0 });
    seen.add(entry.id);
  }
  return { version: 1, unlocked: normalized.slice(0, MAX_RECORDS) };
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
  return {
    total: ACHIEVEMENTS.length,
    unlocked: unlocked.size,
    locked: ACHIEVEMENTS.length - unlocked.size,
    entries: ACHIEVEMENTS.map((achievement) => ({
      ...achievement,
      unlocked: unlocked.has(achievement.id),
      tick: normalized.unlocked.find((entry) => entry.id === achievement.id)?.tick ?? null
    }))
  };
}
