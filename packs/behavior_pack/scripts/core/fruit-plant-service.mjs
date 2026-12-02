import { FRUIT_PLANT_PROFILES, getFruitPlantLifecycle } from "./fruit-plant-profiles.mjs";

const LIFECYCLE_ORDER = Object.freeze(["dormant", "healthy", "flowering", "fruiting"]);
const MAX_FRUIT_COUNT = 64;
const clampCount = value => Number.isFinite(Number(value)) ? Math.max(0, Math.min(MAX_FRUIT_COUNT, Math.floor(Number(value)))) : 0;

function lifecycleStep(current, expected) {
  if (expected === "dormant") return "dormant";
  const currentIndex = LIFECYCLE_ORDER.indexOf(current);
  const expectedIndex = LIFECYCLE_ORDER.indexOf(expected);
  if (currentIndex < 0 || expectedIndex < 0) return null;
  if (currentIndex === expectedIndex) return current;
  return LIFECYCLE_ORDER[currentIndex + Math.sign(expectedIndex - currentIndex)];
}

export function createFruitPlantState(plantId, { day = 0, fruitCount = 0, lastProcessedDay = day } = {}) {
  const id = String(plantId ?? "");
  if (!FRUIT_PLANT_PROFILES[id]) return null;
  const safeDay = Number.isFinite(Number(day)) ? Math.max(0, Math.floor(Number(day))) : 0;
  const lifecycle = getFruitPlantLifecycle(id, Math.floor((safeDay % 96) / 8));
  const safeCount = clampCount(fruitCount);
  return {
    version: 2,
    plantId: id,
    lifecycle,
    fruitCount: lifecycle === "fruiting" ? Math.max(1, safeCount) : 0,
    lastProcessedDay: Number.isFinite(Number(lastProcessedDay)) ? Math.max(0, Math.floor(Number(lastProcessedDay))) : safeDay,
    lastHarvestDay: -1
  };
}

export function advanceFruitPlantState(state, currentDay, { climateSuitable = true } = {}) {
  if (!state || ![1, 2].includes(state.version) || !FRUIT_PLANT_PROFILES[state.plantId]) return { ok: false, state, reason: "invalid_state" };
  const day = Number(currentDay);
  if (!Number.isFinite(day) || day < 0) return { ok: false, state, reason: "invalid_day" };
  const wholeDay = Math.floor(day);
  if (wholeDay < state.lastProcessedDay) return { ok: false, state, reason: "time_reversed" };
  const month = Math.floor((wholeDay % 96) / 8);
  const expected = getFruitPlantLifecycle(state.plantId, month);
  if (!expected) return { ok: false, state, reason: "invalid_lifecycle" };
  const previousLifecycle = state.lifecycle;
  const lifecycle = climateSuitable ? lifecycleStep(previousLifecycle, expected) : "dormant";
  if (!lifecycle) return { ok: false, state, reason: "invalid_lifecycle" };
  const enteredFruiting = lifecycle === "fruiting" && previousLifecycle !== "fruiting";
  const fruitCount = lifecycle === "dormant" ? 0 : enteredFruiting ? Math.max(1, clampCount(state.fruitCount)) : clampCount(state.fruitCount);
  return {
    ok: true,
    changed: lifecycle !== previousLifecycle || wholeDay !== state.lastProcessedDay || fruitCount !== state.fruitCount,
    state: { ...state, version: 2, lifecycle, fruitCount, lastProcessedDay: wholeDay }
  };
}

export function harvestFruitPlant(state, currentDay, amount = 1) {
  if (!state || ![1, 2].includes(state.version) || !FRUIT_PLANT_PROFILES[state.plantId]) return { ok: false, state, reason: "invalid_state" };
  const day = Number(currentDay);
  const count = Number(amount);
  if (!Number.isFinite(day) || day < 0 || !Number.isInteger(count) || count < 1) return { ok: false, state, reason: "invalid_amount_or_day" };
  const advanced = advanceFruitPlantState(state, day);
  if (!advanced.ok) return advanced;
  if (advanced.state.lifecycle !== "fruiting" || advanced.state.fruitCount < count) return { ok: false, state: advanced.state, reason: "not_ripe" };
  return {
    ok: true,
    harvested: count,
    state: { ...advanced.state, lifecycle: "healthy", fruitCount: 0, lastHarvestDay: Math.floor(day) }
  };
}

export function validateFruitPlantState(state) {
  if (!state || ![1, 2].includes(state.version) || !FRUIT_PLANT_PROFILES[state.plantId]) return false;
  return LIFECYCLE_ORDER.includes(state.lifecycle)
    && Number.isInteger(state.fruitCount) && state.fruitCount >= 0 && state.fruitCount <= MAX_FRUIT_COUNT
    && Number.isInteger(state.lastProcessedDay) && state.lastProcessedDay >= 0
    && (state.lastHarvestDay === undefined || Number.isInteger(state.lastHarvestDay) && state.lastHarvestDay >= -1);
}
