import test from "node:test";
import assert from "node:assert/strict";
import { buildFaunaAiAudit } from "../tools/audit-fauna-ai.mjs";

test("fauna AI audit reports the complete official roster without claiming full implementation", () => {
  const audit = buildFaunaAiAudit();
  assert.equal(audit.total, 78);
  assert.equal(audit.summary.runtimeTracked, 78);
  assert.equal(audit.summary.customEntities, 56);
  assert.equal(audit.species.length, 78);
  assert.equal(audit.archetypes.reduce((sum, entry) => sum + entry.speciesCount, 0), 78);
  assert.ok(audit.archetypes.every((entry) => entry.anySpeciesBehaviorData <= entry.speciesCount));
  assert.ok(audit.archetypes.some((entry) => entry.group === "aquatic"));
  assert.ok(audit.species.every((entry) => Array.isArray(entry.capabilities)));
  assert.ok(audit.species.every((entry) => typeof entry.entityBehaviorComponentCount === "number"));
});

test("fauna AI audit keeps shared archetype capabilities distinct", () => {
  const audit = buildFaunaAiAudit();
  const salmon = audit.species.find((entry) => entry.id === "salmon");
  const chicken = audit.species.find((entry) => entry.id === "chicken");
  const leopardSeal = audit.species.find((entry) => entry.id === "leopard_seal");
  assert.ok(salmon.capabilities.includes("aquatic-family"));
  assert.ok(chicken.capabilities.includes("social-cohesion"));
  assert.ok(leopardSeal.capabilities.includes("predator-diet"));
});


test("fauna AI audit exposes native melee and Script API predation overlap", () => {
  const audit = buildFaunaAiAudit();
  const overlap = audit.species.filter((entry) => entry.potentialCombatOverlap);
  assert.equal(audit.summary.potentialCombatOverlap, overlap.length);
  for (const entry of overlap) {
    assert.equal(entry.nativeMeleeAttack, true, entry.id);
    assert.equal(entry.scriptPredation, true, entry.id);
    assert.ok(entry.preySpeciesCount > 0, entry.id + " must have a script prey profile");
  }
  assert.ok(audit.summary.nativeMeleeAttack >= audit.summary.potentialCombatOverlap);
  assert.ok(audit.summary.scriptPredation >= audit.summary.potentialCombatOverlap);
});


test("fauna AI audit compares exact native target families with Script API prey profiles", () => {
  const audit = buildFaunaAiAudit();
  const lion = audit.species.find((entry) => entry.id === "lion");
  assert.deepEqual(lion.nativeTargetSpecies, ["boar", "deer", "gazelle", "wildebeest"]);
  assert.deepEqual(lion.nativeScriptTargetOverlap, ["gazelle", "wildebeest", "boar", "deer"]);
  assert.deepEqual(lion.scriptOnlyPrey, []);
  assert.deepEqual(lion.nativeOnlyTargets, []);
  assert.equal(lion.nativeScriptTargetOverlapCount, 4);
  assert.equal(
    audit.summary.nativeScriptTargetPairs,
    audit.species.reduce((sum, entry) => sum + entry.nativeScriptTargetOverlapCount, 0)
  );
});


test("fauna AI audit rejects native TFC target families absent from the official roster", () => {
  const audit = buildFaunaAiAudit();
  assert.equal(audit.summary.unknownNativeTargetSpecies, 0);
  for (const entry of audit.species) {
    assert.deepEqual(entry.nativeTargetUnknownSpecies, [], entry.id);
  }
});
