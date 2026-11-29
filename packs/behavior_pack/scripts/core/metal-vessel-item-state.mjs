import { createMoldState } from "./mold-casting-service.mjs";
import { serializeMoldState, deserializeMoldState } from "./metal-vessel-state-codec.mjs";

export const MOLD_ITEM_STATE_KEY = "tfc:mold_state_v1";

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
  if (serialized === undefined) return { ok: true, reason: "empty", state: createMoldState(capacityMb) };
  if (typeof serialized !== "string") return { ok: false, reason: "invalid_storage_type" };
  try { return { ok: true, reason: "loaded", state: deserializeMoldState(serialized) }; }
  catch (error) { return { ok: false, reason: "corrupt_state", error }; }
}

/** Writes an individual mold's contents without sharing state with other item stacks. */
export function writeMoldItemState(itemStack, state) {
  if (!itemStack || typeof itemStack.setDynamicProperties !== "function") {
    return { ok: false, reason: "invalid_item_stack" };
  }
  const validation = validateSingleMold(itemStack);
  if (validation) return validation;
  let serialized;
  try { serialized = serializeMoldState(state); }
  catch (error) { return { ok: false, reason: "invalid_state", error }; }
  try {
    itemStack.setDynamicProperties({ [MOLD_ITEM_STATE_KEY]: serialized });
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
    itemStack.setDynamicProperties({ [MOLD_ITEM_STATE_KEY]: undefined });
    return { ok: true, reason: "cleared", itemStack };
  } catch (error) { return { ok: false, reason: "clear_failed", error }; }
}
