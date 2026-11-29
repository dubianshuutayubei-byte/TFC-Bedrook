import {
  serializeCrucibleState,
  deserializeCrucibleState,
  serializeMoldState,
  deserializeMoldState
} from "./metal-vessel-state-codec.mjs";

const KEY_PREFIX = "tfc:metal_vessel:v1:";
const MAX_KEY_LENGTH = 128;

function validateKey(key) {
  if (typeof key !== "string" || key.length === 0 || key.length > MAX_KEY_LENGTH) {
    throw new TypeError("a non-empty vessel storage key of at most 128 characters is required");
  }
  return KEY_PREFIX + key;
}
function hasWorldStorage(worldLike) {
  if (!worldLike || typeof worldLike.getDynamicProperty !== "function" ||
      typeof worldLike.setDynamicProperty !== "function") {
    throw new TypeError("world dynamic-property adapter is required");
  }
}
function read(worldLike, key, kind, decoder, fallback) {
  hasWorldStorage(worldLike);
  const storageKey = validateKey(key);
  let raw;
  try { raw = worldLike.getDynamicProperty(storageKey); }
  catch (error) { return { ok: false, reason: "read_failed", error, state: fallback }; }
  if (raw === undefined) return { ok: true, reason: "not_found", state: fallback };
  if (typeof raw !== "string") return { ok: false, reason: "invalid_storage_type", state: fallback };
  try { return { ok: true, reason: "loaded", state: decoder(raw) }; }
  catch (error) { return { ok: false, reason: "corrupt_state", error, state: fallback }; }
}
function write(worldLike, key, state, encoder) {
  hasWorldStorage(worldLike);
  const storageKey = validateKey(key);
  const serialized = encoder(state);
  try {
    worldLike.setDynamicProperty(storageKey, serialized);
    return { ok: true, reason: "saved", bytes: serialized.length };
  } catch (error) {
    return { ok: false, reason: "write_failed", error };
  }
}
export function loadCrucibleWorldState(worldLike, key, fallback) {
  return read(worldLike, key, "crucible", deserializeCrucibleState, fallback);
}
export function saveCrucibleWorldState(worldLike, key, state) {
  return write(worldLike, key, state, serializeCrucibleState);
}
export function loadMoldWorldState(worldLike, key, fallback) {
  return read(worldLike, key, "mold", deserializeMoldState, fallback);
}
export function saveMoldWorldState(worldLike, key, state) {
  return write(worldLike, key, state, serializeMoldState);
}
export function clearMetalVesselWorldState(worldLike, key) {
  hasWorldStorage(worldLike);
  const storageKey = validateKey(key);
  try {
    worldLike.setDynamicProperty(storageKey, undefined);
    return { ok: true, reason: "cleared" };
  } catch (error) {
    return { ok: false, reason: "clear_failed", error };
  }
}
