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

export function createFruitPlantState(plantId, { day = 0, fruitCount = 0, lastProcessedDay = day, climateSuitable = true } = {}) {
  const id = String(plantId ?? "");
  if (!FRUIT_PLANT_PROFILES[id]) return null;
  const safeDay = Number.isFinite(Number(day)) ? Math.max(0, Math.floor(Number(day))) : 0;
  const calendarLifecycle = getFruitPlantLifecycle(id, Math.floor((safeDay % 96) / 8));
  // A newly observed plant must not begin fruiting when its local climate is unsuitable.
  const lifecycle = climateSuitable === false ? "dormant" : calendarLifecycle;
  const safeCount = clampCount(fruitCount);
  return {
    version: 3,
    plantId: id,
    lifecycle,
    fruitCount: lifecycle === "fruiting" ? Math.max(FRUIT_PLANT_PROFILES[id].harvestYield ?? 1, safeCount) : 0,
    lastProcessedDay: Number.isFinite(Number(lastProcessedDay)) ? Math.max(0, Math.floor(Number(lastProcessedDay))) : safeDay,
    lastHarvestDay: -1,
    lastClimateSuitable: climateSuitable !== false
  };
}

export function advanceFruitPlantState(state, currentDay, { climateSuitable = true } = {}) {
  if (!validateFruitPlantState(state)) return { ok: false, state, reason: "invalid_state" };
  const day = Number(currentDay);
  if (!Number.isFinite(day) || day < 0) return { ok: false, state, reason: "invalid_day" };
  const wholeDay = Math.floor(day);
  if (wholeDay < state.lastProcessedDay) return { ok: false, state, reason: "time_reversed" };
  let lifecycle = state.lifecycle;
  let fruitCount = lifecycle === "fruiting" ? Math.max(FRUIT_PLANT_PROFILES[state.plantId].harvestYield ?? 1, clampCount(state.fruitCount)) : 0;
  const previousClimateSuitable = typeof state.lastClimateSuitable === "boolean" ? state.lastClimateSuitable : climateSuitable;
  for (let simulatedDay = state.lastProcessedDay + 1; simulatedDay <= wholeDay; simulatedDay++) {
    let expected = getFruitPlantLifecycle(state.plantId, Math.floor((simulatedDay % 96) / 8));
    if (!expected) return { ok: false, state, reason: "invalid_lifecycle" };
    // A harvested plant must regrow before another fruit can appear, even if its calendar month remains fruiting.
    const lastHarvestDay = Number.isInteger(state.lastHarvestDay) ? state.lastHarvestDay : -1;
    if (expected === "fruiting" && lastHarvestDay >= 0 && simulatedDay - lastHarvestDay < 8) expected = "healthy";
    const dayClimateSuitable = simulatedDay === wholeDay ? climateSuitable : previousClimateSuitable;
    const nextLifecycle = dayClimateSuitable ? lifecycleStep(lifecycle, expected) : "dormant";
    if (!nextLifecycle) return { ok: false, state, reason: "invalid_lifecycle" };
    if (nextLifecycle === "dormant") fruitCount = 0;
    else if (nextLifecycle === "fruiting") fruitCount = Math.max(FRUIT_PLANT_PROFILES[state.plantId].harvestYield ?? 1, fruitCount);
    lifecycle = nextLifecycle;
  }
  return {
    ok: true,
    changed: lifecycle !== state.lifecycle || wholeDay !== state.lastProcessedDay || fruitCount !== state.fruitCount || state.lastClimateSuitable !== (climateSuitable !== false),
    state: { ...state, version: 3, lifecycle: wholeDay === state.lastProcessedDay && !climateSuitable ? "dormant" : lifecycle, fruitCount: (wholeDay === state.lastProcessedDay && !climateSuitable) ? 0 : fruitCount, lastProcessedDay: wholeDay, lastClimateSuitable: climateSuitable !== false }
  };
}

export function harvestFruitPlant(state, currentDay, amount = 1) {
  if (!state || ![1, 2, 3].includes(state.version) || !FRUIT_PLANT_PROFILES[state.plantId]) return { ok: false, state, reason: "invalid_state" };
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
  if (!state || ![1, 2, 3].includes(state.version) || !FRUIT_PLANT_PROFILES[state.plantId]) return false;
  return LIFECYCLE_ORDER.includes(state.lifecycle)
    && Number.isInteger(state.fruitCount) && state.fruitCount >= 0 && state.fruitCount <= MAX_FRUIT_COUNT
    && (state.lifecycle === "fruiting" ? state.fruitCount >= 1 : state.fruitCount === 0)
    && Number.isInteger(state.lastProcessedDay) && state.lastProcessedDay >= 0
    && (state.lastHarvestDay === undefined || Number.isInteger(state.lastHarvestDay) && state.lastHarvestDay >= -1 && state.lastHarvestDay <= state.lastProcessedDay)
    && (state.lastClimateSuitable === undefined || typeof state.lastClimateSuitable === "boolean")
    && (state.lastClimateSuitable !== false || state.lifecycle === "dormant");
}

export function createFruitTreeSaplingState(treeId, { plantedDay = 0, climateSuitable = true } = {}) {
  const id = String(treeId ?? "");
  const profile = FRUIT_PLANT_PROFILES[id];
  if (!profile || profile.kind !== "fruit_tree") return null;
  const day = Number(plantedDay);
  if (!Number.isFinite(day) || day < 0) return null;
  return {
    version: 2,
    treeId: id,
    status: "growing",
    growthDays: profile.growthDays,
    accumulatedGrowthDays: 0,
    plantedDay: Math.floor(day),
    lastProcessedDay: Math.floor(day),
    lastClimateSuitable: climateSuitable !== false
  };
}

/**
 * TFC fruit saplings accumulate growth only during non-dormant months.
 * Climate is checked when the configured growth duration has elapsed, matching
 * FruitTreeSaplingBlock's delayed climate validation before tree creation.
 */
export function advanceFruitTreeSaplingState(state, currentDay, { climateSuitable = true } = {}) {
  if (!validateFruitTreeSaplingState(state)) {
    return { ok: false, state, reason: "invalid_state" };
  }
  const day = Number(currentDay);
  if (!Number.isFinite(day) || day < 0) return { ok: false, state, reason: "invalid_day" };
  const wholeDay = Math.floor(day);
  if (wholeDay < state.lastProcessedDay) return { ok: false, state, reason: "time_reversed" };
  if (state.status !== "growing") return { ok: true, changed: false, state };
  let accumulated = Math.max(0, Math.floor(Number(state.accumulatedGrowthDays) || 0));
  let status = "growing";
  const previousClimateSuitable = typeof state.lastClimateSuitable === "boolean" ? state.lastClimateSuitable : climateSuitable;
  for (let simulatedDay = state.lastProcessedDay + 1; simulatedDay <= wholeDay; simulatedDay++) {
    const lifecycle = getFruitPlantLifecycle(state.treeId, Math.floor((simulatedDay % 96) / 8));
    if (lifecycle !== "dormant") accumulated++;
    if (accumulated >= state.growthDays) {
      const maturityClimateSuitable = simulatedDay === wholeDay ? climateSuitable : previousClimateSuitable;
      status = maturityClimateSuitable ? "mature" : "dead";
      break;
    }
  }
  const next = { ...state, version: 2, accumulatedGrowthDays: accumulated, status, lastProcessedDay: wholeDay, lastClimateSuitable: climateSuitable !== false };
  return { ok: true, changed: status !== state.status || accumulated !== state.accumulatedGrowthDays || wholeDay !== state.lastProcessedDay || state.lastClimateSuitable !== (climateSuitable !== false), state: next };
}

export function validateFruitTreeSaplingState(state) {
  if (!state || ![1, 2].includes(state.version) || !FRUIT_PLANT_PROFILES[state.treeId] || FRUIT_PLANT_PROFILES[state.treeId].kind !== "fruit_tree") return false;
  return ["growing", "mature", "dead"].includes(state.status)
    && Number.isInteger(state.growthDays) && state.growthDays === FRUIT_PLANT_PROFILES[state.treeId].growthDays
    && Number.isInteger(state.accumulatedGrowthDays) && state.accumulatedGrowthDays >= 0 && state.accumulatedGrowthDays <= state.growthDays
    && Number.isInteger(state.plantedDay) && state.plantedDay >= 0
    && Number.isInteger(state.lastProcessedDay) && state.lastProcessedDay >= state.plantedDay
    && (state.status === "growing" ? state.accumulatedGrowthDays < state.growthDays : state.accumulatedGrowthDays === state.growthDays)
    && (state.lastClimateSuitable === undefined || typeof state.lastClimateSuitable === "boolean");
}
