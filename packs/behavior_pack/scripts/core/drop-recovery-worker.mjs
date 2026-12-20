import {
  beginRecoverableDropAttempt,
  completeRecoverableDrop,
  resolveRecoverableDrop,
  moveRecoverableDropToEnd
} from "./drop-recovery-service.mjs";
import { saveWorldDropJournal } from "./drop-recovery-storage.mjs";

export const DROP_RECOVERY_MAX_ATTEMPTS_PER_TICK = 2;
export const DROP_RECOVERY_MAX_RECORDS_PER_TICK = 4;

/**
 * Bounded, dependency-injected worker. Every external spawn is preceded by a
 * durable "attempting" write. A missing entity after that point is ambiguous
 * and is never automatically spawned a second time.
 *
 * findTaggedDrop(entry) -> true | false | null (null means query unavailable)
 * spawnTaggedDrop(entry) -> true only after the spawned entity has its token tag
 * persist(journal) -> true only after durable storage succeeds
 */
export async function processDropRecoveryBatch({
  journal: journalInput,
  maxAttempts = DROP_RECOVERY_MAX_ATTEMPTS_PER_TICK,
  maxRecords = DROP_RECOVERY_MAX_RECORDS_PER_TICK,
  findTaggedDrop,
  spawnTaggedDrop,
  persist,
  clearSourceState = async () => false
} = {}) {
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 0
    || !Number.isSafeInteger(maxRecords) || maxRecords < 0) {
    throw new RangeError("worker limits must be non-negative safe integers");
  }
  if (typeof findTaggedDrop !== "function" || typeof spawnTaggedDrop !== "function"
    || typeof persist !== "function" || typeof clearSourceState !== "function") {
    throw new TypeError("drop recovery worker requires find, spawn, and persist callbacks");
  }

  let journal = journalInput;
  let attempts = 0;
  const outcomes = [];
  let recordsScanned = 0;

  const sourceGroups = new Map();
  for (const entry of journal?.entries ?? []) {
    if (entry.sourceCleared !== false) continue;
    const key = JSON.stringify([entry.sourceKey, entry.batchId]);
    if (!sourceGroups.has(key)) sourceGroups.set(key, entry);
  }
  for (const [groupKey, entry] of [...sourceGroups.entries()].slice(0, maxRecords)) {
    recordsScanned++;
    let cleared = false;
    try { cleared = await clearSourceState(entry); } catch { cleared = false; }
    if (!cleared) {
      outcomes.push({ token: entry.token, status: "deferred_source_cleanup" });
      continue;
    }
    const entries = journal.entries.map(item =>
      item.sourceKey === entry.sourceKey && item.batchId === entry.batchId
        ? { ...item, sourceCleared: true } : item
    );
    const next = { ...journal, entries };
    if (!await persist(next)) {
      outcomes.push({ token: entry.token, status: "deferred_source_ack_persist" });
      continue;
    }
    journal = next;
    outcomes.push({ token: entry.token, status: "source_cleared" });
  }

  const candidates = (journal?.entries ?? [])
    .filter(entry => (entry.status === "queued" || entry.status === "attempting")
      && entry.sourceCleared !== false)
    .slice(0, Math.max(0, maxRecords - recordsScanned));
  for (const entry of candidates) {
    let found;
    try { found = await findTaggedDrop(entry); }
    catch { found = null; }
    if (found === null) {
      const rotated = moveRecoverableDropToEnd(journal, entry.token);
      if (rotated !== journal && await persist(rotated)) journal = rotated;
      outcomes.push({ token: entry.token, status: "deferred_query" });
      continue;
    }

    if (found === true) {
      const resolved = resolveRecoverableDrop(journal, entry.token, {
        querySucceeded: true, taggedEntityFound: true
      });
      if (resolved.journal !== journal) {
        if (!await persist(resolved.journal)) {
          outcomes.push({ token: entry.token, status: "deferred_persist" });
          continue;
        }
        journal = resolved.journal;
      }
      outcomes.push({ token: entry.token, status: "delivered_reconciled" });
      continue;
    }

    if (entry.status === "attempting") {
      const resolved = resolveRecoverableDrop(journal, entry.token, {
        querySucceeded: true, taggedEntityFound: false
      });
      if (resolved.journal !== journal) {
        if (!await persist(resolved.journal)) {
          outcomes.push({ token: entry.token, status: "deferred_persist" });
          continue;
        }
        journal = resolved.journal;
      }
      outcomes.push({ token: entry.token, status: "uncertain_no_retry" });
      continue;
    }

    if (attempts >= maxAttempts) {
      outcomes.push({ token: entry.token, status: "deferred_attempt_limit" });
      continue;
    }

    const begun = beginRecoverableDropAttempt(journal, entry.token);
    if (!begun.started || !await persist(begun.journal)) {
      outcomes.push({ token: entry.token, status: "deferred_before_spawn" });
      continue;
    }
    journal = begun.journal;
    attempts++;

    let spawned = false;
    try { spawned = await spawnTaggedDrop(entry); }
    catch { spawned = false; }
    if (!spawned) {
      outcomes.push({ token: entry.token, status: "uncertain_spawn_result" });
      continue;
    }

    const completed = completeRecoverableDrop(journal, entry.token);
    if (!await persist(completed)) {
      outcomes.push({ token: entry.token, status: "spawned_completion_unpersisted" });
      continue;
    }
    journal = completed;
    outcomes.push({ token: entry.token, status: "delivered" });
  }

  const pruned = {
    ...journal,
    entries: journal.entries.filter(entry =>
      entry.status !== "delivered" || entry.sourceCleared !== true
    )
  };
  if (pruned.entries.length !== journal.entries.length) {
    if (await persist(pruned)) journal = pruned;
    else outcomes.push({ status: "deferred_delivered_prune" });
  }
  return { journal, attempts, outcomes };
}

/** Convenience adapter; keeps persistence policy outside the pure worker. */
export function createWorldDropRecoveryWorker(world, callbacks = {}) {
  return options => processDropRecoveryBatch({
    ...options,
    findTaggedDrop: callbacks.findTaggedDrop,
    spawnTaggedDrop: callbacks.spawnTaggedDrop,
    clearSourceState: callbacks.clearSourceState,
    persist: journal => saveWorldDropJournal(world, journal).saved
  });
}
