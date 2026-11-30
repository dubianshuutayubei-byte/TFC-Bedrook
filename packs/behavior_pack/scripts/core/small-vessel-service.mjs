import { advanceFoodDecay } from "./food-service.mjs";
import { readStackPreservation } from "./food-stack-service.mjs";

export const SMALL_VESSEL_CAPACITY = 4;

function normalizeSlot(slot) {
  if (!slot || typeof slot !== "object" || typeof slot.id !== "string" || !slot.id.includes(":")) return null;
  const amount = Number(slot.amount);
  if (!Number.isInteger(amount) || amount < 1 || amount > 64) return null;
  const freshness = Number(slot.freshness);
  return {
    id: slot.id,
    amount,
    lore: Array.isArray(slot.lore) ? slot.lore.filter(line => typeof line === "string").slice(0, 20) : [],
    freshness: Number.isFinite(freshness) ? Math.min(100, Math.max(0, freshness)) : 100,
    lastUpdatedMs: Number.isFinite(Number(slot.lastUpdatedMs)) ? Math.max(0, Number(slot.lastUpdatedMs)) : 0
  };
}

export function createSmallVesselState(input = {}) {
  const source = Array.isArray(input.slots) ? input.slots : [];
  return { slots: Array.from({ length: SMALL_VESSEL_CAPACITY }, (_, index) => normalizeSlot(source[index])) };
}

export function insertSmallVesselItem(input, item, nowMs = Date.now()) {
  const state = createSmallVesselState(input);
  const slot = state.slots.findIndex(entry => entry === null);
  if (slot < 0) return { ok: false, reason: "full", state };
  const normalized = normalizeSlot({ ...item, lastUpdatedMs: nowMs });
  if (!normalized) return { ok: false, reason: "invalid_item", state };
  state.slots[slot] = normalized;
  return { ok: true, slot, state };
}

export function removeSmallVesselItem(input, slotIndex) {
  const state = createSmallVesselState(input);
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= SMALL_VESSEL_CAPACITY || !state.slots[slotIndex]) {
    return { ok: false, reason: "empty", state };
  }
  const item = state.slots[slotIndex];
  state.slots[slotIndex] = null;
  return { ok: true, item, state };
}

export function advanceSmallVesselState(input, nowMs, decayRates = {}, temperatureC = 20) {
  const state = createSmallVesselState(input);
  const requestedNow = Number.isFinite(Number(nowMs)) ? Math.max(0, Number(nowMs)) : 0;
  for (const slot of state.slots) {
    if (!slot) continue;
    const last = slot.lastUpdatedMs > 0 ? slot.lastUpdatedMs : requestedNow;
    const now = Math.max(requestedNow, last);
    const elapsedHours = (now - last) / 3600000;
    const rate = Number(decayRates[slot.id]);
    if (elapsedHours > 0 && Number.isFinite(rate) && rate >= 0) {
      const food = advanceFoodDecay(
        { id: slot.id, freshness: slot.freshness, preservation: readStackPreservation(slot.lore), spoiled: slot.id === "tfc:spoiled_food" },
        elapsedHours,
        { temperatureC, baseDecayPerHour: rate * 0.5 }
      );
      if (food.spoiled && slot.id !== "tfc:spoiled_food") {
        slot.id = "tfc:spoiled_food";
        slot.freshness = 100;
        slot.lore = [];
      } else {
        slot.freshness = food.freshness;
      }
    }
    slot.lastUpdatedMs = now;
  }
  return state;
}
