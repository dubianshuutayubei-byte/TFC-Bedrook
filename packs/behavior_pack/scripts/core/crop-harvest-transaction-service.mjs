const PHASES = Object.freeze(["prepared", "outputs_delivered", "crop_reset", "completed"]);
const OUTPUT_ID_PATTERN = /^[a-z0-9_.-]+:[a-z0-9_./-]+$/;
function isRecord(value) { return value !== null && typeof value === "object" && !Array.isArray(value); }
function clone(value) { return JSON.parse(JSON.stringify(value)); }

export function createCropHarvestJournal(input = {}) {
  if (!isRecord(input)) throw new TypeError("Harvest journal input must be an object.");
  const transactionId = String(input.transactionId ?? "").trim();
  const cropKey = String(input.cropKey ?? "").trim();
  const playerId = String(input.playerId ?? "").trim();
  if (!transactionId || !cropKey || !playerId) throw new TypeError("transactionId, cropKey and playerId are required.");
  if (!Array.isArray(input.outputs) || input.outputs.length === 0) throw new TypeError("At least one output is required.");
  const outputs = input.outputs.map((entry) => {
    if (!isRecord(entry) || typeof entry.id !== "string" || !OUTPUT_ID_PATTERN.test(entry.id)) throw new TypeError("Every output requires a namespaced item id.");
    if (!Number.isSafeInteger(entry.amount) || entry.amount < 1) throw new RangeError("Output amount must be a positive safe integer.");
    return { id: entry.id, amount: entry.amount };
  });
  if (new Set(outputs.map((entry) => entry.id)).size !== outputs.length) throw new TypeError("Combine duplicate output ids before creating a journal.");
  const createdAt = Number(input.createdAt ?? 0);
  if (!Number.isFinite(createdAt) || createdAt < 0) throw new RangeError("createdAt must be a non-negative finite number.");
  return { version: 1, transactionId, cropKey, playerId, outputs, outputFingerprint: JSON.stringify(outputs), phase: "prepared", createdAt, updatedAt: createdAt, recoveryRequired: false };
}

export function validateCropHarvestJournal(journal) {
  if (!isRecord(journal) || journal.version !== 1 || !PHASES.includes(journal.phase)) return false;
  try {
    const normalized = createCropHarvestJournal(journal);
    return normalized.transactionId === journal.transactionId && normalized.cropKey === journal.cropKey
      && normalized.playerId === journal.playerId
      && typeof journal.createdAt === "number" && Number.isFinite(journal.createdAt)
      && normalized.createdAt === journal.createdAt
      && JSON.stringify(normalized.outputs) === JSON.stringify(journal.outputs)
      && typeof journal.outputFingerprint === "string" && journal.outputFingerprint === JSON.stringify(normalized.outputs)
      && typeof journal.outputFingerprint === "string" && journal.outputFingerprint === JSON.stringify(normalized.outputs)
      && typeof journal.updatedAt === "number" && Number.isFinite(journal.updatedAt)
      && journal.updatedAt >= journal.createdAt && typeof journal.recoveryRequired === "boolean";
  } catch { return false; }
}

export function advanceCropHarvestJournal(journal, nextPhase, now = journal?.updatedAt ?? 0) {
  if (!validateCropHarvestJournal(journal)) throw new TypeError("Cannot advance an invalid crop harvest journal.");
  const allowed = { prepared: "outputs_delivered", outputs_delivered: "crop_reset", crop_reset: "completed", completed: null };
  if (allowed[journal.phase] !== nextPhase) throw new Error("Invalid crop harvest journal phase transition.");
  const timestamp = Number(now);
  if (!Number.isFinite(timestamp) || timestamp < journal.updatedAt) throw new RangeError("Journal timestamps must be monotonic.");
  return { ...clone(journal), phase: nextPhase, updatedAt: timestamp, recoveryRequired: false };
}

/** Never replay delivery from an ambiguous prepared journal; reconcile inventory to avoid duplication. */
export function getCropHarvestRecoveryAction(journal) {
  if (!validateCropHarvestJournal(journal)) return { action: "manual_review", reason: "invalid_journal" };
  switch (journal.phase) {
    case "prepared": return { action: "reconcile_inventory", reason: "delivery_may_have_occurred" };
    case "outputs_delivered": return { action: "reset_crop", reason: "outputs_confirmed_delivered" };
    case "crop_reset": return { action: "finalize", reason: "crop_reset_confirmed" };
    case "completed": return { action: "none", reason: "already_completed" };
    default: return { action: "manual_review", reason: "unknown_phase" };
  }
}

export function markCropHarvestJournalForRecovery(journal) {
  if (!validateCropHarvestJournal(journal)) throw new TypeError("Cannot mark an invalid crop harvest journal for recovery.");
  return { ...clone(journal), recoveryRequired: true };
}
