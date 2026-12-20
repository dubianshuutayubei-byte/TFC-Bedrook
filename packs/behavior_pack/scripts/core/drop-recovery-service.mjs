/**
 * Bounded, JSON-safe journal for container item drops.
 *
 * World-property writes and spawnItem are not atomic. An attempted spawn whose
 * tagged entity cannot be found is therefore uncertain and must not be retried
 * automatically: the item may have moved or been picked up.
 */
export const DROP_JOURNAL_VERSION = 1;
export const DROP_JOURNAL_MAX_ENTRIES = 128;
const DROP_STATUSES = new Set(["queued", "attempting", "delivered", "uncertain"]);

function cloneJsonValue(value, label) {
  let serialized;
  try { serialized = JSON.stringify(value); }
  catch { throw new TypeError(label + " must be JSON serializable"); }
  if (serialized === undefined) throw new TypeError(label + " must be JSON serializable");
  return JSON.parse(serialized);
}

function validateRecord(entry) {
  if (!entry || typeof entry.token !== "string" || !entry.token.trim()
    || typeof entry.dimensionId !== "string" || !entry.dimensionId
    || !entry.location || !["x", "y", "z"].every(key => Number.isFinite(entry.location[key]))
    || !entry.stack || typeof entry.stack.typeId !== "string" || !entry.stack.typeId
    || !Number.isSafeInteger(entry.stack.amount) || entry.stack.amount < 1
    || !Array.isArray(entry.stack.lore) || !entry.stack.lore.every(line => typeof line === "string")
    || !Array.isArray(entry.stack.dynamicProperties)
    || !DROP_STATUSES.has(entry.status)
    || !Number.isFinite(entry.createdAt)) {
    throw new TypeError("invalid container drop journal entry");
  }
  const propertyIds = entry.stack.dynamicProperties.map(property => property?.id);
  if (propertyIds.some(id => typeof id !== "string" || !id)
    || new Set(propertyIds).size !== propertyIds.length) {
    throw new TypeError("invalid or duplicate item dynamic property");
  }
  if (entry.stack.metadataVersion !== undefined) {
    const stack = entry.stack;
    if (stack.metadataVersion !== 1
      || (stack.nameTag !== null && typeof stack.nameTag !== "string")
      || typeof stack.keepOnDeath !== "boolean"
      || !["none", "inventory", "slot"].includes(stack.lockMode)
      || !Array.isArray(stack.canDestroy) || !stack.canDestroy.every(value => typeof value === "string")
      || !Array.isArray(stack.canPlaceOn) || !stack.canPlaceOn.every(value => typeof value === "string")) {
      throw new TypeError("invalid versioned item metadata snapshot");
    }
    for (const property of stack.dynamicProperties) {
      if (!property?.value || !["string", "number", "boolean", "vector3"].includes(property.value.type)) {
        throw new TypeError("invalid encoded item dynamic property");
      }
      const value = property.value.value;
      if (property.value.type === "vector3") {
        if (!value || !["x", "y", "z"].every(key => Number.isFinite(value[key]))) {
          throw new TypeError("invalid encoded vector3 item property");
        }
      } else if (typeof value !== property.value.type
        || (property.value.type === "number" && !Number.isFinite(value))) {
        throw new TypeError("invalid encoded item property value");
      }
    }
  }
  const hasSource = entry.sourceKey !== undefined || entry.batchId !== undefined || entry.sourceCleared !== undefined;
  if (hasSource && (typeof entry.sourceKey !== "string" || !entry.sourceKey
    || typeof entry.batchId !== "string" || !entry.batchId
    || typeof entry.sourceCleared !== "boolean")) {
    throw new TypeError("invalid container source acknowledgement");
  }
  cloneJsonValue(entry.stack.dynamicProperties, "item dynamic properties");
}

export function createDropJournal(input = {}) {
  if (input.version !== undefined && input.version !== DROP_JOURNAL_VERSION) {
    throw new Error("unsupported drop journal version");
  }
  const entries = input.entries ?? [];
  if (!Array.isArray(entries) || entries.length > DROP_JOURNAL_MAX_ENTRIES) {
    throw new RangeError("invalid or oversized drop journal");
  }
  const cloned = entries.map(entry => cloneJsonValue(entry, "drop journal entry"));
  cloned.forEach(validateRecord);
  const tokens = cloned.map(entry => entry.token);
  if (new Set(tokens).size !== tokens.length) throw new Error("duplicate drop journal token");
  return { version: DROP_JOURNAL_VERSION, entries: cloned };
}

export function enqueueRecoverableDrop(journalInput, record) {
  const journal = createDropJournal(journalInput);
  const entry = {
    token: record?.token,
    dimensionId: record?.dimensionId,
    location: record?.location,
    stack: record?.stack,
    sourceKey: record?.sourceKey,
    batchId: record?.batchId,
    sourceCleared: record?.sourceCleared,
    status: "queued",
    createdAt: Number.isFinite(record?.createdAt) ? record.createdAt : 0
  };
  validateRecord(entry);
  if (journal.entries.some(item => item.token === entry.token)) return journal;
  if (journal.entries.length >= DROP_JOURNAL_MAX_ENTRIES) {
    throw new RangeError("drop journal is full");
  }
  return { ...journal, entries: [...journal.entries, cloneJsonValue(entry, "drop journal entry")] };
}

function updateEntry(journalInput, token, updater) {
  const journal = createDropJournal(journalInput);
  const index = journal.entries.findIndex(entry => entry.token === token);
  if (index < 0) return { journal, entry: null, changed: false };
  const entries = journal.entries.map((entry, i) => i === index ? updater(entry) : entry);
  return { journal: createDropJournal({ ...journal, entries }), entry: entries[index], changed: true };
}

export function beginRecoverableDropAttempt(journalInput, token) {
  const result = updateEntry(journalInput, token, entry =>
    entry.status === "queued" ? { ...entry, status: "attempting" } : entry);
  return { ...result, started: result.entry?.status === "attempting"
    && journalInput.entries.find(entry => entry.token === token)?.status === "queued" };
}

export function completeRecoverableDrop(journalInput, token) {
  return updateEntry(journalInput, token, entry => ({ ...entry, status: "delivered" })).journal;
}

export function resolveRecoverableDrop(journalInput, token, observation) {
  const journal = createDropJournal(journalInput);
  const entry = journal.entries.find(item => item.token === token);
  if (!entry) return { journal, resolution: "missing" };
  if (observation?.querySucceeded !== true) return { journal, resolution: "defer" };
  if (observation.taggedEntityFound === true) {
    return { journal: completeRecoverableDrop(journal, token), resolution: "delivered" };
  }
  if (entry.status === "queued") return { journal, resolution: "safe_to_attempt" };
  if (entry.status === "attempting") {
    const uncertain = updateEntry(journal, token, item => ({ ...item, status: "uncertain" }));
    return { journal: uncertain.journal, resolution: "ambiguous" };
  }
  return { journal, resolution: entry.status === "uncertain" ? "ambiguous" : "delivered" };
}

export function pruneDeliveredRecoverableDrops(journalInput) {
  const journal = createDropJournal(journalInput);
  return { ...journal, entries: journal.entries.filter(entry =>
    entry.status !== "delivered" || entry.sourceCleared === false
  ) };
}

/**
 * Enqueue a complete container-break batch atomically in memory.
 * Either every new record is validated and included, or the input journal is
 * left untouched by throwing. Existing tokens are idempotent.
 */
export function enqueueRecoverableDrops(journalInput, records) {
  const journal = createDropJournal(journalInput);
  if (!Array.isArray(records)) throw new TypeError("drop batch must be an array");
  const known = new Set(journal.entries.map(entry => entry.token));
  const additions = [];
  for (const record of records) {
    const entry = {
      token: record?.token,
      dimensionId: record?.dimensionId,
      location: record?.location,
      stack: record?.stack,
      sourceKey: record?.sourceKey,
      batchId: record?.batchId,
      sourceCleared: record?.sourceCleared,
      status: "queued",
      createdAt: Number.isFinite(record?.createdAt) ? record.createdAt : 0
    };
    validateRecord(entry);
    if (known.has(entry.token)) continue;
    known.add(entry.token);
    additions.push(cloneJsonValue(entry, "drop journal entry"));
  }
  if (journal.entries.length + additions.length > DROP_JOURNAL_MAX_ENTRIES) {
    throw new RangeError("drop journal batch exceeds capacity");
  }
  return { ...journal, entries: [...journal.entries, ...additions] };
}

/** Move a deferred pending record behind other records to avoid queue starvation. */
export function moveRecoverableDropToEnd(journalInput, token) {
  const journal = createDropJournal(journalInput);
  const index = journal.entries.findIndex(entry => entry.token === token);
  if (index < 0 || index === journal.entries.length - 1) return journal;
  const entries = [...journal.entries];
  const [entry] = entries.splice(index, 1);
  entries.push(entry);
  return createDropJournal({ ...journal, entries });
}


/**
 * Read-only operational summary for diagnostics and manual review.
 * Does not mutate, prune, or resolve journal entries.
 */
export function summarizeDropRecoveryJournal(journalInput) {
  const journal = createDropJournal(journalInput);
  const summary = {
    total: journal.entries.length,
    capacity: DROP_JOURNAL_MAX_ENTRIES,
    queued: 0,
    attempting: 0,
    delivered: 0,
    uncertain: 0,
    sourceCleanupPending: 0,
    deliveredAwaitingSourceAck: 0,
    needsManualReview: 0
  };
  for (const entry of journal.entries) {
    summary[entry.status]++;
    if (entry.sourceCleared === false) {
      summary.sourceCleanupPending++;
      if (entry.status === "delivered") summary.deliveredAwaitingSourceAck++;
    }
    if (entry.status === "uncertain") summary.needsManualReview++;
  }
  return summary;
}
