import test from "node:test";
import assert from "node:assert/strict";
import {
  createDropJournal,
  enqueueRecoverableDrop,
  beginRecoverableDropAttempt,
  completeRecoverableDrop,
  resolveRecoverableDrop,
  pruneDeliveredRecoverableDrops
} from "../packs/behavior_pack/scripts/core/drop-recovery-service.mjs";

const record = {
  token: "batch_slot_0",
  dimensionId: "minecraft:overworld",
  location: { x: 1, y: 2, z: 3 },
  stack: {
    typeId: "tfc:food/apple",
    amount: 2,
    lore: ["TFC_FRESHNESS:92"],
    dynamicProperties: [{ id: "tfc:temperature_c", value: 80 }]
  },
  createdAt: 10
};

test("drop journal preserves item lore and dynamic properties in JSON-safe payloads", () => {
  const journal = enqueueRecoverableDrop(createDropJournal(), record);
  assert.equal(journal.entries.length, 1);
  assert.deepEqual(journal.entries[0].location, record.location);
  assert.deepEqual(journal.entries[0].stack, record.stack);
  assert.equal(journal.entries[0].status, "queued");
  assert.doesNotThrow(() => JSON.stringify(journal));
});

test("enqueue is idempotent by unique drop token", () => {
  const journal = enqueueRecoverableDrop(enqueueRecoverableDrop(createDropJournal(), record), record);
  assert.equal(journal.entries.length, 1);
});

test("attempt is marked before external spawn and cannot be started twice", () => {
  const queued = enqueueRecoverableDrop(createDropJournal(), record);
  const started = beginRecoverableDropAttempt(queued, record.token);
  assert.equal(started.started, true);
  assert.equal(started.entry.status, "attempting");
  const repeated = beginRecoverableDropAttempt(started.journal, record.token);
  assert.equal(repeated.started, false);
  assert.equal(repeated.entry.status, "attempting");
});

test("failed entity query defers without changing the journal", () => {
  const queued = enqueueRecoverableDrop(createDropJournal(), record);
  const result = resolveRecoverableDrop(queued, record.token, { querySucceeded: false });
  assert.equal(result.resolution, "defer");
  assert.equal(result.journal.entries[0].status, "queued");
});

test("known tagged entity resolves an attempted drop as delivered", () => {
  const queued = enqueueRecoverableDrop(createDropJournal(), record);
  const started = beginRecoverableDropAttempt(queued, record.token);
  const result = resolveRecoverableDrop(started.journal, record.token,
    { querySucceeded: true, taggedEntityFound: true });
  assert.equal(result.resolution, "delivered");
  assert.equal(result.journal.entries[0].status, "delivered");
});

test("missing entity after an attempt becomes uncertain and is never respawned", () => {
  const queued = enqueueRecoverableDrop(createDropJournal(), record);
  const started = beginRecoverableDropAttempt(queued, record.token);
  const result = resolveRecoverableDrop(started.journal, record.token,
    { querySucceeded: true, taggedEntityFound: false });
  assert.equal(result.resolution, "ambiguous");
  assert.equal(result.journal.entries[0].status, "uncertain");
});

test("queued drop with successful empty query remains safe to attempt", () => {
  const queued = enqueueRecoverableDrop(createDropJournal(), record);
  const result = resolveRecoverableDrop(queued, record.token,
    { querySucceeded: true, taggedEntityFound: false });
  assert.equal(result.resolution, "safe_to_attempt");
});

test("delivered entries can be pruned without changing pending entries", () => {
  const queued = enqueueRecoverableDrop(createDropJournal(), record);
  const delivered = completeRecoverableDrop(queued, record.token);
  assert.equal(pruneDeliveredRecoverableDrops(delivered).entries.length, 0);
});

test("invalid entries, unsupported versions, duplicate tokens, and overflow fail closed", () => {
  assert.throws(() => createDropJournal({ version: 2, entries: [] }), /unsupported/);
  assert.throws(() => enqueueRecoverableDrop({}, { ...record, stack: { ...record.stack, amount: 0 } }), /invalid/);
  assert.throws(() => createDropJournal({ entries: [{ ...record, status: "queued" }, { ...record, status: "queued" }] }), /duplicate/);
  const full = { version: 1, entries: Array.from({ length: 128 }, (_, i) => ({
    ...record, token: "token_" + i, status: "queued"
  })) };
  assert.throws(() => enqueueRecoverableDrop(full, { ...record, token: "overflow" }), /full/);
  assert.throws(() => createDropJournal({ entries: [...full.entries, record] }), /oversized/);
});
