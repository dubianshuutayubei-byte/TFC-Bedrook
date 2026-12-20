import { createDropJournal } from "./drop-recovery-service.mjs";

export const DROP_JOURNAL_WORLD_PROPERTY = "tfc:container_drop_journal";
export const DROP_JOURNAL_MAX_SERIALIZED_CHARS = 24000;

/**
 * Parse the world-property value without silently replacing corruption with an
 * empty journal. Callers must preserve the original property on invalid data.
 */
export function readDropJournalValue(raw) {
  if (raw === undefined) return { status: "empty", journal: createDropJournal() };
  if (typeof raw !== "string") return { status: "invalid", journal: null, reason: "not a string" };
  if (raw.length > DROP_JOURNAL_MAX_SERIALIZED_CHARS) {
    return { status: "invalid", journal: null, reason: "serialized journal exceeds safety limit" };
  }
  try {
    const parsed = JSON.parse(raw);
    return { status: "valid", journal: createDropJournal(parsed) };
  } catch (error) {
    return { status: "invalid", journal: null, reason: error?.message ?? "invalid journal" };
  }
}

export function serializeDropJournalValue(journalInput) {
  const journal = createDropJournal(journalInput);
  const serialized = JSON.stringify(journal);
  if (serialized.length > DROP_JOURNAL_MAX_SERIALIZED_CHARS) {
    throw new RangeError("serialized drop journal exceeds safety limit");
  }
  return serialized;
}

/**
 * Adapter for the Bedrock world API. Inject world for deterministic tests.
 * Invalid existing data is never overwritten by an empty/default journal.
 */
export function loadWorldDropJournal(world) {
  let raw;
  try { raw = world.getDynamicProperty(DROP_JOURNAL_WORLD_PROPERTY); }
  catch (error) { return { status: "unavailable", journal: null, error }; }
  return readDropJournalValue(raw);
}

export function saveWorldDropJournal(world, journalInput) {
  let serialized;
  try { serialized = serializeDropJournalValue(journalInput); }
  catch (error) { return { status: "invalid", saved: false, error }; }
  try {
    world.setDynamicProperty(DROP_JOURNAL_WORLD_PROPERTY, serialized);
    return { status: "saved", saved: true, serializedLength: serialized.length };
  } catch (error) {
    return { status: "unavailable", saved: false, error };
  }
}
