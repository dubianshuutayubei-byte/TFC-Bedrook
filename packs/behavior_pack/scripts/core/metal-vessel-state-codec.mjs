import { createCrucibleState, getCrucibleAmount } from "./crucible-service.mjs";
import { createMoldState } from "./mold-casting-service.mjs";

export const METAL_VESSEL_STATE_VERSION = 1;
const MAX_SERIALIZED_LENGTH = 8192;

function finite(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${name} must be finite`);
  return value;
}
function cloneComponents(components) {
  if (!components || typeof components !== "object" || Array.isArray(components)) throw new TypeError("components must be an object");
  const copy = {};
  for (const [id, amount] of Object.entries(components)) {
    if (!id || finite(amount, `components.${id}`) <= 0) throw new RangeError(`invalid component: ${id}`);
    copy[id] = amount;
  }
  return copy;
}
function parsePayload(serialized, expectedKind) {
  if (typeof serialized !== "string" || serialized.length === 0 || serialized.length > MAX_SERIALIZED_LENGTH) {
    throw new RangeError("serialized vessel state has invalid length");
  }
  let payload;
  try { payload = JSON.parse(serialized); } catch { throw new Error("serialized vessel state is not valid JSON"); }
  if (!payload || payload.schemaVersion !== METAL_VESSEL_STATE_VERSION || payload.kind !== expectedKind) {
    throw new Error("unsupported vessel state schema or kind");
  }
  return payload.state;
}

export function serializeCrucibleState(state) {
  const capacityMb = finite(state?.capacityMb, "capacityMb");
  const temperatureC = finite(state?.temperatureC, "temperatureC");
  const components = cloneComponents(state?.components);
  if (capacityMb <= 0 || temperatureC < 0) throw new RangeError("invalid crucible capacity or temperature");
  const canonical = { capacityMb, temperatureC, components, alloyId: state.alloyId ?? null };
  getCrucibleAmount(canonical);
  return JSON.stringify({ schemaVersion: METAL_VESSEL_STATE_VERSION, kind: "crucible", state: canonical });
}

export function deserializeCrucibleState(serialized) {
  const raw = parsePayload(serialized, "crucible");
  const state = {
    capacityMb: finite(raw?.capacityMb, "capacityMb"),
    temperatureC: finite(raw?.temperatureC, "temperatureC"),
    components: cloneComponents(raw?.components),
    alloyId: raw?.alloyId ?? null
  };
  if (state.capacityMb <= 0 || state.temperatureC < 0) throw new RangeError("invalid crucible state");
  getCrucibleAmount(state);
  return state;
}

export function serializeMoldState(state) {
  const capacityMb = finite(state?.capacityMb, "capacityMb");
  if (capacityMb <= 0) throw new RangeError("mold capacity must be positive");
  const contents = state.contents == null ? null : {
    alloyId: state.contents.alloyId ?? null,
    components: cloneComponents(state.contents.components),
    amountMb: finite(state.contents.amountMb, "contents.amountMb"),
    temperatureC: finite(state.contents.temperatureC, "contents.temperatureC")
  };
  if (contents && (contents.amountMb <= 0 || contents.amountMb > capacityMb || contents.temperatureC < 0)) {
    throw new RangeError("invalid mold contents");
  }
  if (contents) {
    const sum = Object.values(contents.components).reduce((a, b) => a + b, 0);
    if (Math.abs(sum - contents.amountMb) > Math.max(1e-7, contents.amountMb * 1e-9)) throw new Error("mold component total mismatch");
    if (Object.keys(contents.components).length > 1 && !contents.alloyId) throw new Error("mixed mold contents require an alloy id");
  }
  const cooled = state.cooled === true;
  if (cooled && !contents) throw new Error("empty mold cannot be cooled");
  return JSON.stringify({ schemaVersion: METAL_VESSEL_STATE_VERSION, kind: "mold", state: { capacityMb, contents, cooled } });
}

export function deserializeMoldState(serialized) {
  const raw = parsePayload(serialized, "mold");
  const capacityMb = finite(raw?.capacityMb, "capacityMb");
  if (capacityMb <= 0) throw new RangeError("mold capacity must be positive");
  const state = raw.contents === null ? createMoldState(capacityMb) : {
    capacityMb,
    contents: {
      alloyId: raw.contents?.alloyId ?? null,
      components: cloneComponents(raw.contents?.components),
      amountMb: finite(raw.contents?.amountMb, "contents.amountMb"),
      temperatureC: finite(raw.contents?.temperatureC, "contents.temperatureC")
    },
    cooled: raw.cooled === true
  };
  if (state.contents) {
    if (state.contents.amountMb <= 0 || state.contents.amountMb > capacityMb || state.contents.temperatureC < 0) throw new RangeError("invalid mold contents");
    const sum = Object.values(state.contents.components).reduce((a, b) => a + b, 0);
    if (Math.abs(sum - state.contents.amountMb) > Math.max(1e-7, state.contents.amountMb * 1e-9)) throw new Error("mold component total mismatch");
    if (Object.keys(state.contents.components).length > 1 && !state.contents.alloyId) throw new Error("mixed mold contents require an alloy id");
  }
  if (state.cooled && !state.contents) throw new Error("empty mold cannot be cooled");
  return state;
}
