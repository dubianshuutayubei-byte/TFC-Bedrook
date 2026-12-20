import test from "node:test";
import assert from "node:assert/strict";
import {
  createDropJournal,
  enqueueRecoverableDrop,
  enqueueRecoverableDrops,
  beginRecoverableDropAttempt,
  completeRecoverableDrop,
  resolveRecoverableDrop,
  pruneDeliveredRecoverableDrops,
  summarizeDropRecoveryJournal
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


test("batch enqueue is atomic, validates all entries and is idempotent", async () => {
  const { enqueueRecoverableDrops } = await import("../packs/behavior_pack/scripts/core/drop-recovery-service.mjs");
  const first = enqueueRecoverableDrops(createDropJournal(), [
    { token: "batch_a", dimensionId: "minecraft:overworld", location: { x: 1, y: 2, z: 3 }, stack: { typeId: "minecraft:apple", amount: 2, lore: [], dynamicProperties: [] }, createdAt: 1 },
    { token: "batch_b", dimensionId: "minecraft:overworld", location: { x: 2, y: 2, z: 3 }, stack: { typeId: "minecraft:bread", amount: 1, lore: [], dynamicProperties: [] }, createdAt: 1 }
  ]);
  assert.equal(first.entries.length, 2);
  const repeated = enqueueRecoverableDrops(first, [
    { token: "batch_a", dimensionId: "minecraft:overworld", location: { x: 1, y: 2, z: 3 }, stack: { typeId: "minecraft:apple", amount: 2, lore: [], dynamicProperties: [] }, createdAt: 1 }
  ]);
  assert.equal(repeated.entries.length, 2);
  assert.throws(() => enqueueRecoverableDrops(first, [
    { token: "batch_c", dimensionId: "minecraft:overworld", location: { x: 3, y: 2, z: 3 }, stack: { typeId: "minecraft:apple", amount: 1, lore: [], dynamicProperties: [] }, createdAt: 1 },
    { token: "bad", dimensionId: "", location: { x: 0, y: 0, z: 0 }, stack: { typeId: "minecraft:apple", amount: 1, lore: [], dynamicProperties: [] }, createdAt: 1 }
  ]), /invalid container drop journal entry/);
  assert.equal(first.entries.length, 2);
});

test("batch enqueue rejects capacity overflow without returning a partial batch", async () => {
  const { enqueueRecoverableDrops, DROP_JOURNAL_MAX_ENTRIES } = await import("../packs/behavior_pack/scripts/core/drop-recovery-service.mjs");
  const base = createDropJournal({ entries: Array.from({ length: DROP_JOURNAL_MAX_ENTRIES - 1 }, (_, index) => ({
    token: "existing_" + index, dimensionId: "minecraft:overworld", location: { x: 0, y: 0, z: 0 },
    stack: { typeId: "minecraft:apple", amount: 1, lore: [], dynamicProperties: [] }, status: "queued", createdAt: 1
  })) });
  assert.throws(() => enqueueRecoverableDrops(base, [
    { token: "new_a", dimensionId: "minecraft:overworld", location: { x: 0, y: 0, z: 0 }, stack: { typeId: "minecraft:apple", amount: 1, lore: [], dynamicProperties: [] }, createdAt: 1 },
    { token: "new_b", dimensionId: "minecraft:overworld", location: { x: 0, y: 0, z: 0 }, stack: { typeId: "minecraft:apple", amount: 1, lore: [], dynamicProperties: [] }, createdAt: 1 }
  ]), /exceeds capacity/);
});


test("journal accepts and preserves versioned complete ItemStack snapshots", async () => {
  const snapshot = {
    metadataVersion: 1, typeId: "minecraft:bucket", amount: 1, lore: ["label"],
    nameTag: "Stored item", keepOnDeath: true, lockMode: "inventory",
    canDestroy: ["minecraft:stone"], canPlaceOn: ["minecraft:barrel"],
    dynamicProperties: [{ id: "tfc:fluid_amount", value: { type: "number", value: 250 } }]
  };
  const journal = enqueueRecoverableDrop(createDropJournal(), {
    token: "complete_metadata", dimensionId: "minecraft:overworld",
    location: { x: 1, y: 2, z: 3 }, stack: snapshot, createdAt: 5
  });
  assert.deepEqual(journal.entries[0].stack, snapshot);
});

test("journal rejects malformed versioned ItemStack metadata", () => {
  const snapshot = {
    metadataVersion: 1, typeId: "minecraft:bucket", amount: 1, lore: [],
    nameTag: null, keepOnDeath: false, lockMode: "invalid",
    canDestroy: [], canPlaceOn: [], dynamicProperties: []
  };
  assert.throws(() => enqueueRecoverableDrop(createDropJournal(), {
    token: "bad_metadata", dimensionId: "minecraft:overworld",
    location: { x: 1, y: 2, z: 3 }, stack: snapshot, createdAt: 5
  }), /versioned item metadata/);
});


test("delivered journal entries are retained until their source is acknowledged", async () => {
  const { pruneDeliveredRecoverableDrops } = await import("../packs/behavior_pack/scripts/core/drop-recovery-service.mjs");
  const journal = createDropJournal({ entries: [
    { token:"safe",dimensionId:"minecraft:overworld",location:{x:0,y:0,z:0},stack:{typeId:"minecraft:apple",amount:1,lore:[],dynamicProperties:[]},status:"delivered",createdAt:1,sourceKey:"tfc:barrel:key",batchId:"batch_safe",sourceCleared:true },
    { token:"pending",dimensionId:"minecraft:overworld",location:{x:0,y:0,z:0},stack:{typeId:"minecraft:apple",amount:1,lore:[],dynamicProperties:[]},status:"delivered",createdAt:1,sourceKey:"tfc:barrel:key2",batchId:"batch_pending",sourceCleared:false }
  ]});
  assert.deepEqual(pruneDeliveredRecoverableDrops(journal).entries.map(entry=>entry.token),["pending"]);
});


test("single and batch enqueue preserve source acknowledgement metadata", () => {
 const record = {
  token:"source_record",dimensionId:"minecraft:overworld",location:{x:0,y:0,z:0},
  stack:{typeId:"minecraft:apple",amount:1,lore:[],dynamicProperties:[]},
  sourceKey:"tfc:barrel:1",batchId:"batch-1",sourceCleared:false
 };
 const one = enqueueRecoverableDrop(createDropJournal(),record);
 const many = enqueueRecoverableDrops(createDropJournal(),[record]);
 assert.equal(one.entries[0].sourceKey,record.sourceKey);
 assert.equal(one.entries[0].batchId,record.batchId);
 assert.equal(one.entries[0].sourceCleared,false);
 assert.deepEqual(many.entries[0],one.entries[0]);
});


test("journal summary reports pending, uncertain, and source-acknowledgement states without mutation", () => {
 const journal=createDropJournal({
  entries:[
   {...record,token:"summary_queued",status:"queued"},
   {...record,token:"summary_attempting",status:"attempting"},
   {...record,token:"summary_delivered",status:"delivered",sourceKey:"tfc:barrel:a",batchId:"batch-a",sourceCleared:false},
   {...record,token:"summary_uncertain",status:"uncertain"}
  ]
 });
 const before=JSON.stringify(journal);
 const summary=summarizeDropRecoveryJournal(journal);
 assert.deepEqual(summary,{
  total:4,capacity:128,queued:1,attempting:1,delivered:1,uncertain:1,
  sourceCleanupPending:1,deliveredAwaitingSourceAck:1,needsManualReview:1
 });
 assert.equal(JSON.stringify(journal),before);
});

test("journal summary rejects malformed records instead of hiding them", () => {
 assert.throws(()=>summarizeDropRecoveryJournal({entries:[{token:"broken"}]}));
});
