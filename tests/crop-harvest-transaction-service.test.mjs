import test from "node:test";
import assert from "node:assert/strict";
import { createCropHarvestJournal, validateCropHarvestJournal, advanceCropHarvestJournal, getCropHarvestRecoveryAction, markCropHarvestJournalForRecovery } from "../packs/behavior_pack/scripts/core/crop-harvest-transaction-service.mjs";
const input = { transactionId: "harvest-1001", cropKey: "overworld:12,64,-8", playerId: "player-1", outputs: [{ id: "tfc:wheat", amount: 3 }, { id: "tfc:wheat_seeds", amount: 1 }], createdAt: 100 };

test("harvest journal validates normalized, bounded output plans", () => {
  const journal = createCropHarvestJournal(input);
  assert.equal(validateCropHarvestJournal(journal), true);
  assert.equal(journal.phase, "prepared");
  assert.throws(() => createCropHarvestJournal({ ...input, outputs: [{ id: "wheat", amount: 1 }] }));
  assert.throws(() => createCropHarvestJournal({ ...input, outputs: [{ id: "tfc:wheat", amount: 0 }] }));
  assert.throws(() => createCropHarvestJournal({ ...input, outputs: [input.outputs[0], input.outputs[0]] }));
});

test("harvest journal permits only forward, monotonic phase transitions", () => {
  let journal = createCropHarvestJournal(input);
  journal = advanceCropHarvestJournal(journal, "outputs_delivered", 101);
  journal = advanceCropHarvestJournal(journal, "crop_reset", 102);
  journal = advanceCropHarvestJournal(journal, "completed", 103);
  assert.equal(journal.phase, "completed");
  assert.throws(() => advanceCropHarvestJournal(journal, "prepared", 104));
  assert.throws(() => advanceCropHarvestJournal(createCropHarvestJournal(input), "crop_reset", 101));
  assert.throws(() => advanceCropHarvestJournal(createCropHarvestJournal(input), "outputs_delivered", 99));
});

test("recovery never automatically redelivers outputs from an ambiguous prepared journal", () => {
  const journal = createCropHarvestJournal(input);
  assert.deepEqual(getCropHarvestRecoveryAction(journal), { action: "reconcile_inventory", reason: "delivery_may_have_occurred" });
  assert.deepEqual(getCropHarvestRecoveryAction(advanceCropHarvestJournal(journal, "outputs_delivered", 101)), { action: "reset_crop", reason: "outputs_confirmed_delivered" });
});

test("recovery advances safely after crop reset and does not replay completed transactions", () => {
  let journal = advanceCropHarvestJournal(createCropHarvestJournal(input), "outputs_delivered", 101);
  journal = advanceCropHarvestJournal(journal, "crop_reset", 102);
  assert.deepEqual(getCropHarvestRecoveryAction(journal), { action: "finalize", reason: "crop_reset_confirmed" });
  journal = advanceCropHarvestJournal(journal, "completed", 103);
  assert.deepEqual(getCropHarvestRecoveryAction(journal), { action: "none", reason: "already_completed" });
});

test("journal validation rejects altered output plans and coerced timestamps", () => {
  const journal = createCropHarvestJournal(input);
  assert.equal(validateCropHarvestJournal({ ...journal, outputs: [{ id: "tfc:wheat", amount: 99 }, { id: "tfc:wheat_seeds", amount: 1 }] }), false);
  assert.equal(validateCropHarvestJournal({ ...journal, outputFingerprint: "tampered" }), false);
  assert.equal(validateCropHarvestJournal({ ...journal, outputs: [{ id: "tfc:wheat", amount: 3, injected: true }, { id: "tfc:wheat_seeds", amount: 1 }] }), false);
  assert.equal(validateCropHarvestJournal({ ...journal, createdAt: "100" }), false);
  assert.equal(validateCropHarvestJournal({ ...journal, updatedAt: "100" }), false);
  assert.equal(validateCropHarvestJournal({ ...journal, updatedAt: 99 }), false);
});

test("recovery flags preserve the journal and reject malformed state", () => {
  const journal = createCropHarvestJournal(input);
  const flagged = markCropHarvestJournalForRecovery(journal);
  assert.equal(flagged.recoveryRequired, true);
  assert.equal(flagged.transactionId, journal.transactionId);
  assert.equal(validateCropHarvestJournal({ ...journal, phase: "unknown" }), false);
  assert.deepEqual(getCropHarvestRecoveryAction(null), { action: "manual_review", reason: "invalid_journal" });
});
