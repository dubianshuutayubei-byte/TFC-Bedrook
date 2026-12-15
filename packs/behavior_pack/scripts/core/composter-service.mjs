/**
 * TFC 1.21.x composter state model.
 * Input tiers and processing rules follow ComposterBlockEntity and BuiltinItemTags.
 * Biome rainfall supplied by the Bedrock runtime is an explicitly approximate input.
 */
export const COMPOSTER_CAPACITY = 16;
export const DEFAULT_COMPOSTER_READY_TICKS = 240000;

const GREEN_LOW = new Set(["tfc:alfalfa"]);
const GREEN_MEDIUM = new Set(["tfc:grain", "tfc:maize", "tfc:barley", "tfc:oat", "tfc:rye", "tfc:rice"]);
const GREEN_HIGH = new Set([
  "tfc:vegetable", "tfc:fruit", "tfc:beet", "tfc:cabbage", "tfc:carrot",
  "tfc:garlic", "tfc:onion", "tfc:squash", "tfc:potato", "tfc:lentils",
  "tfc:soybean", "tfc:peanuts", "tfc:cassava", "tfc:green_beans", "tfc:pumpkin",
  "tfc:melon", "tfc:tomato", "tfc:green_bell_pepper", "tfc:red_bell_pepper", "tfc:yellow_bell_pepper", "tfc:radish", "tfc:sugarcane",
  "tfc:food/cranberry", "tfc:food/banana", "tfc:food/blackberry", "tfc:food/raspberry", "tfc:food/blueberry", "tfc:food/elderberry", "tfc:food/snowberry", "tfc:food/bunchberry", "tfc:food/gooseberry", "tfc:food/cloudberry", "tfc:food/strawberry", "tfc:food/wintergreen_berry", "tfc:food/cherry", "tfc:food/green_apple", "tfc:food/lemon", "tfc:food/olive", "tfc:food/orange", "tfc:food/peach", "tfc:food/plum", "tfc:food/red_apple"
]);
const BROWN_LOW = new Set([
  "minecraft:oak_leaves", "minecraft:spruce_leaves", "minecraft:birch_leaves",
  "minecraft:jungle_leaves", "minecraft:acacia_leaves", "minecraft:dark_oak_leaves",
  "minecraft:mangrove_leaves", "minecraft:cherry_leaves", "minecraft:pale_oak_leaves",
  "minecraft:azalea_leaves", "minecraft:flowering_azalea_leaves", "minecraft:hanging_roots", "tfc:canola"
]);
const BROWN_MEDIUM = new Set(["tfc:wood_ash", "tfc:jute"]);
const BROWN_HIGH = new Set(["minecraft:paper", "tfc:jute_fiber"]);
const POISONS = new Set(["minecraft:bone", "minecraft:bone_meal", "minecraft:bone_block", "tfc:raw_meat", "minecraft:beef", "minecraft:porkchop", "minecraft:chicken", "minecraft:mutton", "minecraft:rabbit",
  "tfc:cooked_meat", "tfc:dried_meat", "tfc:salted_meat", "tfc:smoked_meat"]);

export function createComposterState({ green = 0, brown = 0, lastUpdateTick = 0, rotten = false, ready = false } = {}) {
  return {
    green: clampInteger(green, 0, COMPOSTER_CAPACITY),
    brown: clampInteger(brown, 0, COMPOSTER_CAPACITY),
    lastUpdateTick: finiteNonNegative(lastUpdateTick, "lastUpdateTick"),
    rotten: Boolean(rotten),
    ready: Boolean(ready) && !rotten && Number(green) >= COMPOSTER_CAPACITY && Number(brown) >= COMPOSTER_CAPACITY
  };
}

function clampInteger(value, min, max) {
  if (!Number.isInteger(value)) throw new TypeError("compost amount must be an integer");
  return Math.min(max, Math.max(min, value));
}
function finiteNonNegative(value, name) {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(name + " must be a non-negative finite number");
  return value;
}

export function classifyCompostInput(itemId, { itemRotten = false } = {}) {
  if (POISONS.has(itemId)) return { type: "poison", amount: 0 };
  // Java TFC intentionally checks browns before greens because plant tags overlap.
  if (BROWN_LOW.has(itemId)) return { type: "brown", amount: 1 };
  if (BROWN_MEDIUM.has(itemId)) return { type: "brown", amount: 2 };
  if (BROWN_HIGH.has(itemId)) return { type: "brown", amount: itemRotten ? 2 : 4 };
  if (GREEN_LOW.has(itemId)) return { type: "green", amount: 1 };
  if (GREEN_MEDIUM.has(itemId)) return { type: "green", amount: 2 };
  if (GREEN_HIGH.has(itemId)) return { type: "green", amount: itemRotten ? 2 : 4 };
  return { type: "none", amount: 0 };
}

export function addCompostInput(state, itemId, options = {}) {
  const current = createComposterState(state);
  const input = classifyCompostInput(itemId, options);
  if (input.type === "none") return { state: current, accepted: false, reason: "unsupported" };
  // Official TFC checks green/brown channels before the rotten-state guard:
  // rotten composters can still accept plant matter, but cannot be un-rotted.
  if (input.type === "poison") {
    if (current.rotten) return { state: current, accepted: false, reason: "rotten" };
    return { state: { ...current, rotten: true, ready: false }, accepted: true, reason: "poison" };
  }
  const key = input.type;
  if (current[key] >= COMPOSTER_CAPACITY) return { state: current, accepted: false, reason: "full" };
  const lastUpdateTick = options.nowTick === undefined ? current.lastUpdateTick : finiteNonNegative(options.nowTick, "nowTick");
  return {
    state: { ...current, [key]: Math.min(COMPOSTER_CAPACITY, current[key] + input.amount), lastUpdateTick, ready: false },
    accepted: true,
    reason: "added"
  };
}

export function getComposterStage(state) {
  const total = state.green + state.brown;
  return total === 0 ? 0 : Math.max(1, Math.min(8, Math.floor(total / 4)));
}

export function calculateComposterReadyTicks({
  baseTicks = DEFAULT_COMPOSTER_READY_TICKS,
  averageRainfallMm = 250,
  adjacentComposters = 0
} = {}) {
  const base = finiteNonNegative(baseTicks, "baseTicks");
  const rainfall = finiteNonNegative(averageRainfallMm, "averageRainfallMm");
  const adjacent = clampInteger(adjacentComposters, 0, 4);
  let result = base;
  if (rainfall < 150) result *= Math.floor((150 - rainfall) / 50 + 1);
  else if (rainfall > 350) result *= Math.floor((rainfall - 350) / 50 + 1);
  for (let i = 0; i < adjacent; i++) result *= 1.05;
  return Math.floor(result);
}

export function advanceComposterState(state, {
  nowTick,
  baseTicks = DEFAULT_COMPOSTER_READY_TICKS,
  averageRainfallMm = 250,
  adjacentComposters = 0
}) {
  const current = createComposterState(state);
  const now = finiteNonNegative(nowTick, "nowTick");
  if (current.rotten || current.ready || current.green < COMPOSTER_CAPACITY || current.brown < COMPOSTER_CAPACITY) return current;
  const elapsed = Math.max(0, now - current.lastUpdateTick);
  const required = calculateComposterReadyTicks({ baseTicks, averageRainfallMm, adjacentComposters });
  return elapsed >= required ? { ...current, ready: true } : current;
}

export function extractComposterOutput(state) {
  const current = createComposterState(state);
  const amount = current.ready ? 1 : current.rotten ? Math.floor(Math.min(current.green, current.brown) / 4) : 0;
  return {
    itemId: current.ready ? "tfc:compost" : current.rotten ? "tfc:rotten_compost" : null,
    amount,
    state: createComposterState()
  };
}

export function resetComposterClock(state, nowTick) {
  return { ...createComposterState(state), lastUpdateTick: finiteNonNegative(nowTick, "nowTick"), ready: false };
}
