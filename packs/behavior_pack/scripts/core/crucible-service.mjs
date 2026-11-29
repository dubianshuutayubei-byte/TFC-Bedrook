import { findMatchingAlloys } from "./metal-service.mjs";

function finite(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${name} must be finite`);
  return value;
}
function totalAmount(components) {
  return Object.values(components).reduce((sum, amount) => sum + amount, 0);
}
function cloneState(state) {
  return { capacityMb: state.capacityMb, temperatureC: state.temperatureC, components: { ...state.components }, alloyId: state.alloyId ?? null };
}
function validateState(state) {
  if (!state || typeof state !== "object" || Array.isArray(state)) throw new TypeError("crucible state is required");
  const capacity = finite(state.capacityMb, "capacityMb");
  const temperature = finite(state.temperatureC, "temperatureC");
  if (capacity <= 0 || temperature < 0) throw new RangeError("invalid crucible capacity or temperature");
  if (!state.components || typeof state.components !== "object" || Array.isArray(state.components)) throw new TypeError("components must be an object");
  for (const [id, amount] of Object.entries(state.components)) {
    if (!id || finite(amount, `components.${id}`) <= 0) throw new RangeError(`invalid component amount: ${id}`);
  }
  if (totalAmount(state.components) > capacity + 1e-9) throw new RangeError("crucible is over capacity");
}

export function createCrucibleState(capacityMb = 1000) {
  const capacity = finite(capacityMb, "capacityMb");
  if (capacity <= 0) throw new RangeError("capacityMb must be positive");
  return { capacityMb: capacity, temperatureC: 20, components: {}, alloyId: null };
}

/** Adds a fully molten metal batch. The operation is immutable and rejects overflow. */
export function addMoltenMetal(state, { metalId, amountMb, temperatureC }, metalDatabase) {
  validateState(state);
  if (typeof metalId !== "string" || !metalId) throw new TypeError("metalId is required");
  const amount = finite(amountMb, "amountMb");
  const temperature = finite(temperatureC, "temperatureC");
  if (amount <= 0 || temperature < 0) throw new RangeError("amountMb must be positive and temperatureC non-negative");
  const metal = metalDatabase?.metals?.find(entry => entry.id === metalId);
  if (!metal) throw new Error(`unknown metal: ${metalId}`);
  if (temperature + 1e-9 < metal.meltTemperatureC) throw new RangeError(`${metalId} is below its melting temperature`);
  const currentAmount = totalAmount(state.components);
  if (currentAmount + amount > state.capacityMb + 1e-9) throw new RangeError("crucible capacity exceeded");
  if (!Number.isFinite(metal.specificHeatCapacity) || metal.specificHeatCapacity <= 0) throw new Error(`invalid heat capacity: ${metalId}`);
  const currentHeatCapacity = Object.entries(state.components).reduce((sum, [id, existingAmount]) => {
    const existingMetal = metalDatabase?.metals?.find(entry => entry.id === id);
    if (!existingMetal || !Number.isFinite(existingMetal.specificHeatCapacity) || existingMetal.specificHeatCapacity <= 0) {
      throw new Error(`unknown metal or invalid heat capacity in crucible: ${id}`);
    }
    return sum + existingAmount * existingMetal.specificHeatCapacity;
  }, 0);
  const incomingHeatCapacity = amount * metal.specificHeatCapacity;
  const nextTemperature = currentAmount === 0 ? temperature :
    (state.temperatureC * currentHeatCapacity + temperature * incomingHeatCapacity) / (currentHeatCapacity + incomingHeatCapacity);
  const next = cloneState(state);
  next.components[metalId] = (next.components[metalId] ?? 0) + amount;
  next.temperatureC = nextTemperature;
  next.alloyId = null;
  return next;
}

/** Resolves the exact component-ratio recipe; ambiguous matches are rejected. */
export function resolveCrucibleAlloy(state, alloyDatabase, metalDatabase) {
  validateState(state);
  const total = totalAmount(state.components);
  if (total <= 0) return { resolved: false, reason: "empty_crucible", state: cloneState(state) };
  const matches = findMatchingAlloys(state.components, alloyDatabase);
  if (matches.length === 0) return { resolved: false, reason: "no_matching_alloy", state: cloneState(state) };
  if (matches.length > 1) return { resolved: false, reason: "ambiguous_alloy", matches, state: cloneState(state) };
  const alloyId = matches[0];
  const alloy = metalDatabase.metals.find(entry => entry.id === alloyId);
  if (!alloy) return { resolved: false, reason: "unknown_alloy_output", state: cloneState(state) };
  if (state.temperatureC + 1e-9 < alloy.meltTemperatureC) {
    return { resolved: false, reason: "alloy_below_melting_temperature", requiredTemperatureC: alloy.meltTemperatureC, state: cloneState(state) };
  }
  const next = cloneState(state);
  next.alloyId = alloyId;
  return { resolved: true, alloyId, amountMb: total, state: next };
}

/** Pours an exact amount into a mold payload while preserving the remaining melt composition. */
export function pourCrucible(state, amountMb, moldCapacityMb) {
  validateState(state);
  const amount = finite(amountMb, "amountMb");
  const moldCapacity = finite(moldCapacityMb, "moldCapacityMb");
  const available = totalAmount(state.components);
  if (amount <= 0 || moldCapacity <= 0) throw new RangeError("pour amount and mold capacity must be positive");
  if (amount > moldCapacity + 1e-9) throw new RangeError("mold capacity exceeded");
  if (amount > available + 1e-9) throw new RangeError("insufficient molten metal");
  if (state.alloyId == null && Object.keys(state.components).length > 1) {
    throw new Error("mixed metals must be resolved to a valid alloy before pouring");
  }
  const ratio = amount / available;
  const pouredComponents = {};
  const remainingComponents = {};
  for (const [id, value] of Object.entries(state.components)) {
    const poured = value * ratio;
    const remaining = value - poured;
    if (poured > 1e-9) pouredComponents[id] = poured;
    if (remaining > 1e-9) remainingComponents[id] = remaining;
  }
  const next = cloneState(state);
  next.components = remainingComponents;
  if (Object.keys(remainingComponents).length === 0) {
    next.temperatureC = 20;
    next.alloyId = null;
  }
  return {
    casting: { alloyId: state.alloyId, components: pouredComponents, amountMb: amount, temperatureC: state.temperatureC },
    state: next
  };
}

export function getCrucibleAmount(state) {
  validateState(state);
  return totalAmount(state.components);
}
