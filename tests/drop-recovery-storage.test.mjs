import test from "node:test";
import assert from "node:assert/strict";
import {
  DROP_JOURNAL_WORLD_PROPERTY,
  DROP_JOURNAL_MAX_SERIALIZED_BYTES,
  utf8ByteLength,
  readDropJournalValue,
  serializeDropJournalValue,
  loadWorldDropJournal,
  saveWorldDropJournal
} from "../packs/behavior_pack/scripts/core/drop-recovery-storage.mjs";
import { enqueueRecoverableDrop } from "../packs/behavior_pack/scripts/core/drop-recovery-service.mjs";

const record = {
  token: "world_drop_1",
  dimensionId: "minecraft:overworld",
  location: { x: 0, y: 64, z: 0 },
  stack: { typeId: "tfc:food/apple", amount: 1, lore: ["freshness"], dynamicProperties: [] },
  createdAt: 1
};

test("missing world property loads as an empty journal", () => {
  assert.equal(readDropJournalValue(undefined).status, "empty");
});

test("malformed and oversized world properties fail closed", () => {
  assert.equal(readDropJournalValue("{").status, "invalid");
  assert.equal(readDropJournalValue("x".repeat(24001)).status, "invalid");
});

test("world journal round-trips complete item metadata", () => {
  const journal = enqueueRecoverableDrop({}, record);
  const serialized = serializeDropJournalValue(journal);
  const loaded = readDropJournalValue(serialized);
  assert.equal(loaded.status, "valid");
  assert.deepEqual(loaded.journal, journal);
});

test("load adapter distinguishes API errors from an empty journal", () => {
  const result = loadWorldDropJournal({ getDynamicProperty() { throw new Error("unavailable"); } });
  assert.equal(result.status, "unavailable");
  assert.equal(result.journal, null);
});

test("save adapter writes only validated bounded journal JSON", () => {
  let writtenKey, writtenValue;
  const world = { setDynamicProperty(key, value) { writtenKey = key; writtenValue = value; } };
  const result = saveWorldDropJournal(world, enqueueRecoverableDrop({}, record));
  assert.equal(result.saved, true);
  assert.equal(writtenKey, DROP_JOURNAL_WORLD_PROPERTY);
  assert.equal(readDropJournalValue(writtenValue).status, "valid");
});

test("save adapter does not overwrite storage when serialization is invalid", () => {
  let writes = 0;
  const world = { setDynamicProperty() { writes++; } };
  const result = saveWorldDropJournal(world, { version: 99, entries: [] });
  assert.equal(result.saved, false);
  assert.equal(writes, 0);
});

test("journal size guard measures UTF-8 bytes rather than JavaScript characters", () => {
  assert.equal(utf8ByteLength("abc"), 3);
  assert.equal(utf8ByteLength("果実"), 6);
  assert.equal(utf8ByteLength("🍎"), 4);
  assert.equal(DROP_JOURNAL_MAX_SERIALIZED_BYTES, 24000);
  assert.equal(readDropJournalValue('"🍎'.repeat(6001) + '"').status, "invalid");
});


test("world storage round-trips full versioned ItemStack metadata snapshots", async () => {
  const snapshot = {
    metadataVersion: 1, typeId: "minecraft:bucket", amount: 1, lore: ["fluid"],
    nameTag: null, keepOnDeath: false, lockMode: "none",
    canDestroy: [], canPlaceOn: [],
    dynamicProperties: [{ id: "tfc:fluid_amount", value: { type: "number", value: 1000 } }]
  };
  const journal = enqueueRecoverableDrop({}, {
    token: "storage_metadata", dimensionId: "minecraft:overworld",
    location: { x: 0, y: 64, z: 0 }, stack: snapshot, createdAt: 10
  });
  const raw = serializeDropJournalValue(journal);
  const loaded = readDropJournalValue(raw);
  assert.equal(loaded.status, "valid");
  assert.deepEqual(loaded.journal.entries[0].stack, snapshot);
});
