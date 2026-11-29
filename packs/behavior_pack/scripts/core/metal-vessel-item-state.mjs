import { createMoldState } from "./mold-casting-service.mjs";
import { serializeMoldState, deserializeMoldState } from "./metal-vessel-state-codec.mjs";

export const MOLD_ITEM_STATE_KEY = "tfc:mold_state_v1";
export const MOLD_ITEM_LAST_TICK_KEY = "tfc:mold_last_cooling_tick_v1";

function validateSingleMold(itemStack) {
  if (itemStack?.amount !== 1) return { ok: false, reason: "mold_must_be_single" };
  return null;
}

/** Reads an individual mold's contents from ItemStack dynamic properties. */
export function readMoldItemState(itemStack, capacityMb = 100) {
  if (!itemStack || typeof itemStack.getDynamicProperty !== "function") {
    return { ok: false, reason: "invalid_item_stack" };
  }
  const validation = validateSingleMold(itemStack);
  if (validation) return validation;
  let serialized;
  try { serialized = itemStack.getDynamicProperty(MOLD_ITEM_STATE_KEY); }
  catch (error) { return { ok: false, reason: "read_failed", error }; }
  if (serialized === undefined) return { ok: true, reason: "empty", state: createMoldState(capacityMb), lastUpdatedTick: undefined };
  let lastUpdatedTick;
  try { lastUpdatedTick = itemStack.getDynamicProperty(MOLD_ITEM_LAST_TICK_KEY); } catch (error) { return { ok: false, reason: "tick_read_failed", error }; }
  if (lastUpdatedTick !== undefined && (!Number.isInteger(lastUpdatedTick) || lastUpdatedTick < 0)) return { ok: false, reason: "invalid_tick_state" };
  if (typeof serialized !== "string") return { ok: false, reason: "invalid_storage_type" };
  try { return { ok: true, reason: "loaded", state: deserializeMoldState(serialized), lastUpdatedTick }; }
  catch (error) { return { ok: false, reason: "corrupt_state", error }; }
}

/** Writes an individual mold's contents without sharing state with other item stacks. */
export function writeMoldItemState(itemStack, state, updatedTick) {
  if (!itemStack || typeof itemStack.setDynamicProperties !== "function") {
    return { ok: false, reason: "invalid_item_stack" };
  }
  const validation = validateSingleMold(itemStack);
  if (validation) return validation;
  let serialized;
  try { serialized = serializeMoldState(state); }
  catch (error) { return { ok: false, reason: "invalid_state", error }; }
  if (updatedTick !== undefined && (!Number.isInteger(updatedTick) || updatedTick < 0)) return { ok: false, reason: "invalid_tick" };
  try {
    const properties = { [MOLD_ITEM_STATE_KEY]: serialized };
    if (updatedTick !== undefined) properties[MOLD_ITEM_LAST_TICK_KEY] = updatedTick;
    itemStack.setDynamicProperties(properties);
    return { ok: true, reason: "saved", itemStack };
  } catch (error) { return { ok: false, reason: "write_failed", error }; }
}

/** Clears the per-item payload after a casting is extracted. */
export function clearMoldItemState(itemStack) {
  if (!itemStack || typeof itemStack.setDynamicProperties !== "function") {
    return { ok: false, reason: "invalid_item_stack" };
  }
  const validation = validateSingleMold(itemStack);
  if (validation) return validation;
  try {
    itemStack.setDynamicProperties({ [MOLD_ITEM_STATE_KEY]: undefined, [MOLD_ITEM_LAST_TICK_KEY]: undefined });
    return { ok: true, reason: "cleared", itemStack };
  } catch (error) { return { ok: false, reason: "clear_failed", error }; }
}
