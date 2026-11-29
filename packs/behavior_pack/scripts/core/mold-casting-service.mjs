function finite(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${name} must be finite`);
  return value;
}
function clone(state) {
  return { capacityMb: state.capacityMb, contents: state.contents ? {
    alloyId: state.contents.alloyId ?? null,
    components: { ...state.contents.components },
    amountMb: state.contents.amountMb,
    temperatureC: state.contents.temperatureC
  } : null, cooled: state.cooled === true };
}
function validate(state) {
  if (!state || typeof state !== "object" || Array.isArray(state)) throw new TypeError("mold state is required");
  if (finite(state.capacityMb, "capacityMb") <= 0) throw new RangeError("mold capacity must be positive");
  if (state.contents === null) {
    if (state.cooled) throw new Error("an empty mold cannot be marked cooled");
    return;
  }
  const c = state.contents;
  if (!c || typeof c !== "object" || !c.components || typeof c.components !== "object" || Array.isArray(c.components)) throw new TypeError("invalid mold contents");
  const amount = finite(c.amountMb, "contents.amountMb");
  finite(c.temperatureC, "contents.temperatureC");
  if (amount <= 0 || amount > state.capacityMb + 1e-9 || c.temperatureC < 0) throw new RangeError("invalid casting amount or temperature");
  let sum = 0;
  for (const [id, n] of Object.entries(c.components)) {
    if (!id || finite(n, `components.${id}`) <= 0) throw new RangeError("invalid casting component");
    sum += n;
  }
  if (Math.abs(sum - amount) > Math.max(1e-7, amount * 1e-9)) throw new Error("casting component total does not equal amount");
  if (Object.keys(c.components).length > 1 && !c.alloyId) throw new Error("mixed casting requires a resolved alloy");
}

export function createMoldState(capacityMb = 100) {
  const capacity = finite(capacityMb, "capacityMb");
  if (capacity <= 0) throw new RangeError("capacityMb must be positive");
  return { capacityMb: capacity, contents: null, cooled: false };
}

/** Transfers a complete crucible pour into an empty mold without mutating either input. */
export function fillMold(state, casting) {
  validate(state);
  if (state.contents) throw new Error("mold is already occupied");
  if (!casting || typeof casting !== "object") throw new TypeError("casting payload is required");
  const amount = finite(casting.amountMb, "casting.amountMb");
  const temperature = finite(casting.temperatureC, "casting.temperatureC");
  if (amount <= 0 || amount > state.capacityMb + 1e-9 || temperature < 0) throw new RangeError("casting exceeds mold capacity or has invalid temperature");
  const components = casting.components;
  if (!components || typeof components !== "object" || Array.isArray(components)) throw new TypeError("casting components are required");
  const sum = Object.entries(components).reduce((total, [id, n]) => {
    const amount = finite(n, `components.${id}`);
    if (!id || amount <= 0) throw new RangeError("casting component amounts must be positive");
    return total + amount;
  }, 0);
  if (Math.abs(sum - amount) > Math.max(1e-7, amount * 1e-9)) throw new Error("casting component total does not equal amount");
  if (Object.keys(components).length > 1 && !casting.alloyId) throw new Error("mixed casting requires a resolved alloy");
  return { ...clone(state), contents: { alloyId: casting.alloyId ?? null, components: { ...components }, amountMb: amount, temperatureC: temperature }, cooled: false };
}


/** Advance casting cooling by elapsed ticks using amount × specific heat capacity. */
export function advanceMoldCooling(state, metalDatabase, elapsedTicks, ambientTemperatureC = 20, coolingModifier = 0.8) {
  validate(state);
  if (!Number.isInteger(elapsedTicks) || elapsedTicks < 0) throw new RangeError("elapsedTicks must be a non-negative integer");
  const ambient = finite(ambientTemperatureC, "ambientTemperatureC");
  const modifier = finite(coolingModifier, "coolingModifier");
  if (ambient < 0 || modifier < 0) throw new RangeError("ambient temperature and cooling modifier cannot be negative");
  if (!state.contents) return { cooled: false, reason: "empty_mold", state: clone(state), elapsedTicks };
  if (state.cooled) return { cooled: true, reason: "already_cooled", state: clone(state), elapsedTicks };
  const outputId = state.contents.alloyId ?? Object.keys(state.contents.components)[0];
  const outputMetal = metalDatabase?.metals?.find(entry => entry.id === outputId);
  if (!outputMetal) return { cooled: false, reason: "unknown_casting_metal", state: clone(state), elapsedTicks };
  const solidification = finite(outputMetal.solidificationTemperatureC ?? outputMetal.meltTemperatureC, "solidificationTemperatureC");
  if (ambient >= solidification) return { cooled: false, reason: "ambient_too_hot", requiredBelowC: solidification, state: clone(state), elapsedTicks };
  const heatCapacity = Object.entries(state.contents.components).reduce((sum, [id, amount]) => {
    const metal = metalDatabase.metals.find(entry => entry.id === id);
    if (!metal || !Number.isFinite(metal.specificHeatCapacity) || metal.specificHeatCapacity <= 0) throw new Error(`missing specific heat capacity for casting component: ${id}`);
    return sum + amount * metal.specificHeatCapacity;
  }, 0);
  if (!(heatCapacity > 0)) throw new RangeError("casting heat capacity must be positive");
  const next = clone(state);
  const candidate = Math.max(ambient, next.contents.temperatureC - elapsedTicks * modifier / heatCapacity);
  if (candidate <= solidification) {
    next.contents.temperatureC = solidification;
    next.cooled = true;
    return { cooled: true, reason: "cooled", state: next, outputItemId: `tfc:${outputId}_ingot`, heatCapacity, elapsedTicks };
  }
  next.contents.temperatureC = candidate;
  return { cooled: false, reason: "cooling_in_progress", state: next, temperatureC: candidate, requiredTemperatureC: solidification, remainingTicksEstimate: modifier > 0 ? Math.ceil((candidate - solidification) * heatCapacity / modifier) : null, heatCapacity, elapsedTicks };
}

/** Instantaneous compatibility helper; gameplay uses advanceMoldCooling. */
export function coolMoldCasting(state, metalDatabase, ambientTemperatureC = 20) {
  validate(state);
  const ambient = finite(ambientTemperatureC, "ambientTemperatureC");
  if (ambient < 0) throw new RangeError("ambient temperature cannot be negative");
  if (!state.contents) return { cooled: false, reason: "empty_mold", state: clone(state) };
  if (state.cooled) return { cooled: true, reason: "already_cooled", state: clone(state) };
  const outputId = state.contents.alloyId ?? Object.keys(state.contents.components)[0];
  const metal = metalDatabase?.metals?.find(entry => entry.id === outputId);
  if (!metal) return { cooled: false, reason: "unknown_casting_metal", state: clone(state) };
  const solidification = finite(metal.solidificationTemperatureC ?? metal.meltTemperatureC, "solidificationTemperatureC");
  if (ambient >= solidification) return { cooled: false, reason: "ambient_too_hot", requiredBelowC: solidification, state: clone(state) };
  const next = clone(state);
  next.contents.temperatureC = ambient;
  next.cooled = true;
  return { cooled: true, reason: "cooled", state: next, outputItemId: `tfc:${outputId}_ingot` };
}

/** Extracts a cooled casting and returns the reusable empty mold state. */
export function extractCooledCasting(state) {
  validate(state);
  if (!state.contents) throw new Error("mold is empty");
  if (!state.cooled) throw new Error("casting must cool before extraction");
  const contents = { ...state.contents, components: { ...state.contents.components } };
  return {
    casting: { itemId: `tfc:${contents.alloyId ?? Object.keys(contents.components)[0]}_ingot`, amount: 1, amountMb: contents.amountMb, alloyId: contents.alloyId, components: contents.components },
    state: { capacityMb: state.capacityMb, contents: null, cooled: false }
  };
}
