import { createDropJournal } from "./drop-recovery-service.mjs";

export const DROP_JOURNAL_WORLD_PROPERTY = "tfc:container_drop_journal";
export const DROP_JOURNAL_MAX_SERIALIZED_BYTES = 24000;\n\nexport function utf8ByteLength(value) {\n  let bytes = 0;\n  for (let index = 0; index < value.length; index++) {\n    const code = value.charCodeAt(index);\n    if (code <= 0x7f) bytes += 1;\n    else if (code <= 0x7ff) bytes += 2;\n    else if (code >= 0xd800 && code <= 0xdbff && index + 1 < value.length\n      && value.charCodeAt(index + 1) >= 0xdc00 && value.charCodeAt(index + 1) <= 0xdfff) {\n      bytes += 4; index++;\n    } else bytes += 3;\n  }\n  return bytes;\n}

/**
 * Parse the world-property value without silently replacing corruption with an
 * empty journal. Callers must preserve the original property on invalid data.
 */
export function readDropJournalValue(raw) {
  if (raw === undefined) return { status: "empty", journal: createDropJournal() };
  if (typeof raw !== "string") return { status: "invalid", journal: null, reason: "not a string" };
  if (utf8ByteLength(raw) > DROP_JOURNAL_MAX_SERIALIZED_BYTES) {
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
  if (utf8ByteLength(serialized) > DROP_JOURNAL_MAX_SERIALIZED_BYTES) {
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
    return { status: "saved", saved: true, serializedBytes: utf8ByteLength(serialized) };
  } catch (error) {
    return { status: "unavailable", saved: false, error };
  }
}
