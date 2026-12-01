import { FRUIT_PLANT_PROFILES, getFruitPlantLifecycle } from "./fruit-plant-profiles.mjs";

export function createFruitPlantState(plantId, { day = 0, fruitCount = 0, lastProcessedDay = day } = {}) {
  const profile = FRUIT_PLANT_PROFILES[String(plantId ?? "")];
  if (!profile) return null;
  const safeDay = Number.isFinite(Number(day)) ? Math.max(0, Math.floor(Number(day))) : 0;
  const safeCount = Number.isFinite(Number(fruitCount)) ? Math.max(0, Math.min(64, Math.floor(Number(fruitCount)))) : 0;
  return {
    version: 1,
    plantId: String(plantId),
    lifecycle: getFruitPlantLifecycle(plantId, Math.floor((safeDay % 96) / 8)),
    fruitCount: getFruitPlantLifecycle(plantId, Math.floor((safeDay % 96) / 8)) === "fruiting" ? Math.max(1, safeCount) : safeCount,
    lastProcessedDay: Number.isFinite(Number(lastProcessedDay)) ? Math.max(0, Math.floor(Number(lastProcessedDay))) : safeDay,
    lastHarvestDay: -1
  };
}

export function advanceFruitPlantState(state, currentDay) {
  if (!state || state.version !== 1 || !FRUIT_PLANT_PROFILES[state.plantId]) return { ok: false, state, reason: "invalid_state" };
  const day = Number(currentDay);
  if (!Number.isFinite(day) || day < 0) return { ok: false, state, reason: "invalid_day" };
  const wholeDay = Math.floor(day);
  if (wholeDay < state.lastProcessedDay) return { ok: false, state, reason: "time_reversed" };
  const month = Math.floor((wholeDay % 96) / 8);
  const lifecycle = getFruitPlantLifecycle(state.plantId, month);
  if (!lifecycle) return { ok: false, state, reason: "invalid_lifecycle" };
  const enteredFruiting = lifecycle === "fruiting" && state.lifecycle !== "fruiting";
  const fruitCount = enteredFruiting ? Math.min(64, Math.max(1, state.fruitCount)) : lifecycle === "dormant" ? 0 : state.fruitCount;
  return {
    ok: true,
    changed: lifecycle !== state.lifecycle || wholeDay !== state.lastProcessedDay || fruitCount !== state.fruitCount,
    state: { ...state, lifecycle, fruitCount, lastProcessedDay: wholeDay }
  };
}

export function harvestFruitPlant(state, currentDay, amount = 1) {
  if (!state || state.version !== 1 || !FRUIT_PLANT_PROFILES[state.plantId]) return { ok: false, state, reason: "invalid_state" };
  const day = Number(currentDay);
  const count = Number(amount);
  if (!Number.isFinite(day) || day < 0 || !Number.isInteger(count) || count < 1) return { ok: false, state, reason: "invalid_amount_or_day" };
  const advanced = advanceFruitPlantState(state, day);
  if (!advanced.ok) return advanced;
  if (advanced.state.lifecycle !== "fruiting" || advanced.state.fruitCount < count) return { ok: false, state: advanced.state, reason: "not_ripe" };
  return {
    ok: true,
    harvested: count,
    state: { ...advanced.state, fruitCount: advanced.state.fruitCount - count, lastHarvestDay: Math.floor(day) }
  };
}

export function validateFruitPlantState(state) {
  if (!state || state.version !== 1 || !FRUIT_PLANT_PROFILES[state.plantId]) return false;
  return ["dormant","healthy","flowering","fruiting"].includes(state.lifecycle)
    && Number.isInteger(state.fruitCount) && state.fruitCount >= 0 && state.fruitCount <= 64
    && Number.isInteger(state.lastProcessedDay) && state.lastProcessedDay >= 0;
}
