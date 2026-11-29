import { createCrucibleState, addMoltenMetal, resolveCrucibleAlloy, pourCrucible } from "./crucible-service.mjs";
import { createMoldState, fillMold, coolMoldCasting, extractCooledCasting } from "./mold-casting-service.mjs";
import { loadCrucibleWorldState, saveCrucibleWorldState, loadMoldWorldState, saveMoldWorldState } from "./metal-vessel-world-store.mjs";
import { createMetalVesselStorageKey } from "./metal-vessel-key.mjs";

function blockKey(dimensionId, location, kind) {
  return createMetalVesselStorageKey(dimensionId, location, kind);
}
function loadedOrCreated(result, kind) {
  if (!result.ok) return { ok: false, reason: result.reason, error: result.error };
  return { ok: true, state: result.state, existed: result.reason === "loaded", kind };
}
export function loadCrucibleAt(worldLike, dimensionId, location, capacityMb = 1000) {
  const key = blockKey(dimensionId, location, "crucible");
  return loadedOrCreated(loadCrucibleWorldState(worldLike, key, createCrucibleState(capacityMb)), "crucible");
}
export function loadMoldAt(worldLike, dimensionId, location, capacityMb = 100) {
  const key = blockKey(dimensionId, location, "mold");
  return loadedOrCreated(loadMoldWorldState(worldLike, key, createMoldState(capacityMb)), "mold");
}
export function addMetalToCrucibleAt(worldLike, dimensionId, location, batch, metalDatabase, capacityMb = 1000) {
  const key = blockKey(dimensionId, location, "crucible");
  const loaded = loadCrucibleWorldState(worldLike, key, createCrucibleState(capacityMb));
  if (!loaded.ok) return { ok: false, reason: loaded.reason, error: loaded.error };
  let next;
  try { next = addMoltenMetal(loaded.state, batch, metalDatabase); }
  catch (error) { return { ok: false, reason: "invalid_batch", error, state: loaded.state }; }
  const saved = saveCrucibleWorldState(worldLike, key, next);
  return saved.ok ? { ok: true, reason: "metal_added", state: next, save: saved } : { ok: false, reason: saved.reason, error: saved.error, state: loaded.state };
}
export function resolveCrucibleAt(worldLike, dimensionId, location, alloyDatabase, metalDatabase, capacityMb = 1000) {
  const key = blockKey(dimensionId, location, "crucible");
  const loaded = loadCrucibleWorldState(worldLike, key, createCrucibleState(capacityMb));
  if (!loaded.ok) return { ok: false, reason: loaded.reason, error: loaded.error };
  const result = resolveCrucibleAlloy(loaded.state, alloyDatabase, metalDatabase);
  if (!result.resolved) return { ok: false, reason: result.reason, ...result };
  const saved = saveCrucibleWorldState(worldLike, key, result.state);
  return saved.ok ? { ok: true, reason: "alloy_resolved", ...result } : { ok: false, reason: saved.reason, error: saved.error, state: loaded.state };
}
export function pourCrucibleIntoMoldAt(worldLike, dimensionId, crucibleLocation, moldLocation, amountMb, moldCapacityMb, metalDatabase, alloyDatabase, ambientTemperatureC = 20) {
  const crucibleKey = blockKey(dimensionId, crucibleLocation, "crucible");
  const moldKey = blockKey(dimensionId, moldLocation, "mold");
  const crucibleLoaded = loadCrucibleWorldState(worldLike, crucibleKey, createCrucibleState());
  if (!crucibleLoaded.ok) return { ok: false, reason: "crucible_" + crucibleLoaded.reason, error: crucibleLoaded.error };
  const moldLoaded = loadMoldWorldState(worldLike, moldKey, createMoldState(moldCapacityMb));
  if (!moldLoaded.ok) return { ok: false, reason: "mold_" + moldLoaded.reason, error: moldLoaded.error };
  if (moldLoaded.state.contents) return { ok: false, reason: "mold_occupied" };
  let resolved = crucibleLoaded.state;
  if (Object.keys(resolved.components).length > 1 && !resolved.alloyId) {
    const result = resolveCrucibleAlloy(resolved, alloyDatabase, metalDatabase);
    if (!result.resolved) return { ok: false, reason: result.reason, ...result };
    resolved = result.state;
  }
  let poured, nextMold;
  try {
    poured = pourCrucible(resolved, amountMb, moldCapacityMb);
    nextMold = fillMold(moldLoaded.state, poured.casting);
  } catch (error) { return { ok: false, reason: "pour_rejected", error }; }
  const cooled = coolMoldCasting(nextMold, metalDatabase, ambientTemperatureC);
  if (cooled.cooled) nextMold = cooled.state;
  const moldSaved = saveMoldWorldState(worldLike, moldKey, nextMold);
  if (!moldSaved.ok) return { ok: false, reason: "mold_save_failed", error: moldSaved.error };
  const crucibleSaved = saveCrucibleWorldState(worldLike, crucibleKey, poured.state);
  if (!crucibleSaved.ok) {
    const rollback = saveMoldWorldState(worldLike, moldKey, moldLoaded.state);
    return { ok: false, reason: rollback.ok ? "crucible_save_failed_rolled_back" : "crucible_save_failed_rollback_failed", error: crucibleSaved.error, rollback };
  }
  return { ok: true, reason: "poured", casting: poured.casting, crucible: poured.state, mold: nextMold, cooled: cooled.cooled };
}
export function coolMoldAt(worldLike, dimensionId, location, metalDatabase, ambientTemperatureC = 20, capacityMb = 100) {
  const key = blockKey(dimensionId, location, "mold");
  const loaded = loadMoldWorldState(worldLike, key, createMoldState(capacityMb));
  if (!loaded.ok) return { ok: false, reason: loaded.reason, error: loaded.error };
  const result = coolMoldCasting(loaded.state, metalDatabase, ambientTemperatureC);
  if (!result.cooled) return { ok: false, ...result };
  const saved = saveMoldWorldState(worldLike, key, result.state);
  return saved.ok ? { ok: true, ...result } : { ok: false, reason: saved.reason, error: saved.error, state: loaded.state };
}
export function extractCooledMoldAt(worldLike, dimensionId, location, capacityMb = 100) {
  const key = blockKey(dimensionId, location, "mold");
  const loaded = loadMoldWorldState(worldLike, key, createMoldState(capacityMb));
  if (!loaded.ok) return { ok: false, reason: loaded.reason, error: loaded.error };
  let result;
  try { result = extractCooledCasting(loaded.state); }
  catch (error) { return { ok: false, reason: "extraction_rejected", error }; }
  const saved = saveMoldWorldState(worldLike, key, result.state);
  return saved.ok ? { ok: true, reason: "casting_extracted", ...result } : { ok: false, reason: saved.reason, error: saved.error, state: loaded.state };
}
