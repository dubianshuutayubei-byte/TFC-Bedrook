import { createCrucibleState, resolveCrucibleAlloy, pourCrucible } from "./crucible-service.mjs";
import { createMoldState, fillMold, coolMoldCasting, extractCooledCasting } from "./mold-casting-service.mjs";
import { loadCrucibleWorldState, saveCrucibleWorldState } from "./metal-vessel-world-store.mjs";
import { createMetalVesselStorageKey } from "./metal-vessel-key.mjs";
import { readMoldItemState, writeMoldItemState, clearMoldItemState } from "./metal-vessel-item-state.mjs";
import { createCastingOutputStack } from "./metal-vessel-item-bridge.mjs";

export function pourCrucibleIntoMoldItemAt(worldLike, dimensionId, crucibleLocation, moldItemStack, amountMb, metalDatabase, alloyDatabase, moldCapacityMb = 100) {
  const key = createMetalVesselStorageKey(dimensionId, crucibleLocation, "crucible");
  const moldLoaded = readMoldItemState(moldItemStack, moldCapacityMb);
  if (!moldLoaded.ok) return { ok: false, reason: "mold_" + moldLoaded.reason, error: moldLoaded.error };
  if (moldLoaded.state.contents) return { ok: false, reason: "mold_occupied" };
  const crucibleLoaded = loadCrucibleWorldState(worldLike, key, createCrucibleState());
  if (!crucibleLoaded.ok) return { ok: false, reason: "crucible_" + crucibleLoaded.reason, error: crucibleLoaded.error };
  let resolved = crucibleLoaded.state;
  if (Object.keys(resolved.components).length > 1 && !resolved.alloyId) {
    const alloy = resolveCrucibleAlloy(resolved, alloyDatabase, metalDatabase);
    if (!alloy.resolved) return { ok: false, reason: alloy.reason, ...alloy };
    resolved = alloy.state;
  }
  let poured, filled;
  try {
    poured = pourCrucible(resolved, amountMb, moldCapacityMb);
    filled = fillMold(moldLoaded.state, poured.casting);
  } catch (error) { return { ok: false, reason: "pour_rejected", error }; }
  const moldSaved = writeMoldItemState(moldItemStack, filled);
  if (!moldSaved.ok) return { ok: false, reason: "mold_" + moldSaved.reason, error: moldSaved.error };
  const crucibleSaved = saveCrucibleWorldState(worldLike, key, poured.state);
  if (!crucibleSaved.ok) {
    const rollback = moldLoaded.reason === "empty"
      ? clearMoldItemState(moldItemStack)
      : writeMoldItemState(moldItemStack, moldLoaded.state);
    return { ok: false, reason: rollback.ok ? "crucible_save_failed_rolled_back" : "crucible_save_failed_rollback_failed", error: crucibleSaved.error, rollback };
  }
  return { ok: true, reason: "poured", casting: poured.casting, crucible: poured.state, mold: filled };
}

export function coolMoldItem(moldItemStack, metalDatabase, ambientTemperatureC = 20, capacityMb = 100) {
  const loaded = readMoldItemState(moldItemStack, capacityMb);
  if (!loaded.ok) return { ok: false, reason: loaded.reason, error: loaded.error };
  const result = coolMoldCasting(loaded.state, metalDatabase, ambientTemperatureC);
  if (!result.cooled) return { ok: false, ...result };
  const saved = writeMoldItemState(moldItemStack, result.state);
  return saved.ok ? { ok: true, reason: "cooled", state: result.state } : { ok: false, reason: saved.reason, error: saved.error };
}

export function extractCooledMoldItem(moldItemStack, ItemStackConstructor, nowTick, capacityMb = 100) {
  const loaded = readMoldItemState(moldItemStack, capacityMb);
  if (!loaded.ok) return { ok: false, reason: loaded.reason, error: loaded.error };
  let extracted;
  try { extracted = extractCooledCasting(loaded.state); }
  catch (error) { return { ok: false, reason: "extraction_rejected", error }; }
  let output;
  try { output = createCastingOutputStack(extracted.casting, ItemStackConstructor, nowTick); }
  catch (error) { return { ok: false, reason: "output_creation_failed", error }; }
  const cleared = clearMoldItemState(moldItemStack);
  if (!cleared.ok) return { ok: false, reason: "mold_clear_failed", error: cleared.error };
  return { ok: true, reason: "casting_extracted", casting: extracted.casting, outputStack: output.stack, itemId: output.itemId, moldItemStack };
}
