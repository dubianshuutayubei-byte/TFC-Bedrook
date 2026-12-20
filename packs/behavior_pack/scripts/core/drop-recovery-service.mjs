/**
 * Durable drop journal helpers.
 *
 * A spawn and a world dynamic-property write are not atomic. Once an attempt is
 * marked "attempting", an absent entity is ambiguous (it may have been picked
 * up or moved), so callers must not automatically spawn it again.
 */
export const DROP_JOURNAL_VERSION = 1;
export const DROP_JOURNAL_MAX_ENTRIES = 128;

export function createDropJournal(input = {}) {
  const entries = Array.isArray(input.entries) ? input.entries : [];
  return {
    version: DROP_JOURNAL_VERSION,
    entries: entries
      .filter(entry => entry && typeof entry.token === "string" && entry.token.length > 0)
      .slice(-DROP_JOURNAL_MAX_ENTRIES)
      .map(entry => ({ ...entry }))
  };
}

export function enqueueRecoverableDrop(journalInput, record) {
  if (!record || typeof record.token !== "string" || !record.token.trim()) {
    throw new TypeError("drop token is required");
  }
  const journal = createDropJournal(journalInput);
  if (journal.entries.some(entry => entry.token === record.token)) return journal;
  if (journal.entries.length >= DROP_JOURNAL_MAX_ENTRIES) {
    throw new RangeError("drop journal is full");
  }
  journal.entries.push({
    token: record.token,
    dimensionId: String(record.dimensionId ?? ""),
    location: record.location && Number.isFinite(record.location.x)
      && Number.isFinite(record.location.y) && Number.isFinite(record.location.z)
      ? { x: record.location.x, y: record.location.y, z: record.location.z }
      : null,
    itemId: String(record.itemId ?? ""),
    amount: Number.isSafeInteger(record.amount) && record.amount > 0 ? record.amount : 1,
    status: "queued",
    createdAt: Number.isFinite(record.createdAt) ? record.createdAt : 0
  });
  return journal;
}

export function beginRecoverableDropAttempt(journalInput, token) {
  const journal = createDropJournal(journalInput);
  const index = journal.entries.findIndex(entry => entry.token === token);
  if (index < 0) return { journal, entry: null, started: false };
  const entry = journal.entries[index];
  if (entry.status !== "queued") return { journal, entry: { ...entry }, started: false };
  journal.entries[index] = { ...entry, status: "attempting" };
  return { journal, entry: { ...journal.entries[index] }, started: true };
}

export function completeRecoverableDrop(journalInput, token) {
  const journal = createDropJournal(journalInput);
  const index = journal.entries.findIndex(entry => entry.token === token);
  if (index < 0) return journal;
  journal.entries[index] = { ...journal.entries[index], status: "delivered" };
  return journal;
}

export function resolveRecoverableDrop(journalInput, token, observation) {
  const journal = createDropJournal(journalInput);
  const index = journal.entries.findIndex(entry => entry.token === token);
  if (index < 0) return { journal, resolution: "missing" };
  const entry = journal.entries[index];
  if (observation?.querySucceeded !== true) {
    return { journal, resolution: "defer" };
  }
  if (observation.taggedEntityFound === true) {
    journal.entries[index] = { ...entry, status: "delivered" };
    return { journal, resolution: "delivered" };
  }
  if (entry.status === "queued") return { journal, resolution: "safe_to_attempt" };
  // Once an attempt started, an absent entity cannot distinguish a failed spawn
  // from a moved or already-collected item. Never auto-spawn in this state.
  return { journal, resolution: "ambiguous" };
}

export function pruneDeliveredRecoverableDrops(journalInput) {
  const journal = createDropJournal(journalInput);
  return {
    ...journal,
    entries: journal.entries.filter(entry => entry.status !== "delivered")
  };
}
