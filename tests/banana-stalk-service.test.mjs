import test from "node:test";
import assert from "node:assert/strict";
import {
  createBananaStalkPlacementPlan,
  evaluateBananaStalkPlacement,
  createBananaStalkStateSyncPlan,
  resolveBananaStalkSegments,
  createBananaStalkDeathSyncPlan
} from "../packs/behavior_pack/scripts/core/banana-stalk-service.mjs";

const origin = { x: 12, y: 64, z: -4 };

test("banana stalk plan matches the 6-9 block column feature stage sequence", () => {
  const plan = createBananaStalkPlacementPlan({ origin, height: 7 });
  assert.equal(plan.valid, true);
  assert.equal(plan.totalHeight, 7);
  assert.deepEqual(plan.positions.filter((p, i) => i === 0 || p.stage !== plan.positions[i - 1].stage).map(p => p.stage), [0, 1, 2]);
  assert.equal(plan.positions[0].role, "root");
  assert.equal(plan.positions[1].role, "middle");
  assert.equal(plan.positions[6].role, "top");
  assert.deepEqual(plan.positions.map(position => position.stage), [0, 1, 1, 1, 1, 1, 2]);
  assert.equal(plan.positions.filter(p => p.isVisualTop).length, 1);
  assert.deepEqual(plan.positions.filter(p => p.isVisualTop)[0], { x: 12, y: 70, z: -4, stage: 2, segmentOffset: 1, role: "top", isVisualTop: true });
});

test("banana stalk plan rejects invalid coordinates and out-of-range heights", () => {
  assert.equal(createBananaStalkPlacementPlan({ origin: { x: 0, y: 1.5, z: 0 }, height: 7 }).valid, false);
  assert.equal(createBananaStalkPlacementPlan({ origin, height: 5 }).valid, false);
  assert.equal(createBananaStalkPlacementPlan({ origin, height: 10 }).valid, false);
});

test("banana stalk placement preflights every block before any placement is attempted", () => {
  const plan = createBananaStalkPlacementPlan({ origin, height: 6 });
  const all = plan.positions.map(({ x, y, z }) => ({ x, y, z }));
  assert.equal(evaluateBananaStalkPlacement({ plan, soilSupported: true, replaceablePositions: all }).canPlace, true);
  const blocked = all.slice(0, -1);
  const result = evaluateBananaStalkPlacement({ plan, soilSupported: true, replaceablePositions: blocked });
  assert.equal(result.canPlace, false);
  assert.equal(result.reason, "blocked_space");
  assert.equal(result.blockedAt.y, 69);
  assert.equal(evaluateBananaStalkPlacement({ plan, soilSupported: null, replaceablePositions: all }).reason, "unknown_soil");
  assert.equal(evaluateBananaStalkPlacement({ plan, soilSupported: true, replaceablePositions: all.slice(1) }).reason, "blocked_space");
});

test("banana stalk state sync shares lifecycle while showing fruit only on visual top", () => {
  const plan = createBananaStalkPlacementPlan({ origin, height: 7 });
  const sync = createBananaStalkStateSyncPlan({ plan, lifecycle: "fruiting", bunchStage: "ripe", fruitCount: 4 });
  assert.equal(sync.length, 7);
  assert.ok(sync.every(entry => entry.states["tfc:lifecycle"] === "fruiting"));
  assert.ok(sync.filter(entry => entry.states["tfc:banana_bunch_stage"] === "ripe").length === 1);
  assert.ok(sync.find(entry => entry.states["tfc:banana_bunch_stage"] === "ripe").states["tfc:fruit_count"] === 4);
  assert.ok(sync.filter(entry => entry.states["tfc:banana_bunch_stage"] === "none").every(entry => entry.states["tfc:fruit_count"] === 0));
  assert.equal(createBananaStalkStateSyncPlan({ plan, lifecycle: "unknown" }), null);
  assert.equal(createBananaStalkStateSyncPlan({ plan, lifecycle: "dead" }), null);
});


test("banana stalk resolver validates a contiguous 6-9 segment staged column", () => {
  const segments = Array.from({ length: 7 }, (_, index) => ({
    x: 12, y: 64 + index, z: -4,
    typeId: "tfc:plant/banana_plant",
    stage: index === 0 ? 0 : index === 6 ? 2 : 1
  }));
  const resolved = resolveBananaStalkSegments({ segments });
  assert.equal(resolved.valid, true);
  assert.equal(resolved.positions.length, 7);
  assert.equal(resolveBananaStalkSegments({ segments: segments.slice(0, 5) }).valid, false);
  assert.equal(resolveBananaStalkSegments({ segments: segments.slice(0, 6) }).valid, false);
  assert.equal(resolveBananaStalkSegments({ segments: segments.map((entry, index) => index === 3 ? { ...entry, y: entry.y + 1 } : entry) }).valid, false);
  assert.equal(resolveBananaStalkSegments({ segments: segments.map((entry, index) => index === 4 ? { ...entry, stage: 2 } : entry) }).valid, false);
  assert.equal(resolveBananaStalkSegments({ segments: segments.map((entry, index) => index === 0 ? { ...entry, typeId: "minecraft:air" } : entry) }).valid, false);
});

test("banana death sync clears bunch state across every segment", () => {
  const segments = Array.from({ length: 6 }, (_, index) => ({
    x: 1, y: 20 + index, z: 2,
    typeId: "tfc:plant/banana_plant",
    stage: index === 0 ? 0 : index === 5 ? 2 : 1
  }));
  const plan = createBananaStalkDeathSyncPlan({ segments });
  assert.equal(plan.length, 6);
  assert.ok(plan.every(entry => entry.states["tfc:banana_dead"] === true));
  assert.ok(plan.every(entry => entry.states["tfc:banana_bunch_stage"] === "none"));
  assert.ok(plan.every(entry => entry.states["tfc:fruit_count"] === 0));
  assert.equal(createBananaStalkDeathSyncPlan({ segments: segments.slice(1) }), null);
});
