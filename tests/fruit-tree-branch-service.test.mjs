import test from "node:test";
import assert from "node:assert/strict";
import {
  canFruitTreeBranchSurvive,
  createFruitTreeSaplingMatureBranchState,
  createFruitTreeBranchBlockStates,
  canFruitTreeSaplingSurviveOnBranch,
  canFruitTreeSaplingSurviveOnSoil,
  canSpliceFruitTreeSapling,
  getFruitTreeBranchConnections,
  getFruitTreeSaplingSpliceCapacity
} from "../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs";

test("fruit-tree branch connections classify vertical and horizontal neighbors", () => {
  assert.deepEqual(getFruitTreeBranchConnections({
    north: "branch", east: "other", south: "branch", west: "unknown",
    up: "sapling", down: "plantable"
  }), {
    north: true, east: false, south: true, west: false, up: true, down: true
  });
  assert.deepEqual(getFruitTreeBranchConnections(null), {
    north: false, east: false, south: false, west: false, up: false, down: false
  });
});

test("fruit-tree branches survive on a plantable block or another branch", () => {
  assert.equal(canFruitTreeBranchSurvive({ down: "plantable" }), true);
  assert.equal(canFruitTreeBranchSurvive({ down: "branch" }), true);
  assert.equal(canFruitTreeBranchSurvive({ down: "other" }), false);
});

test("fruit-tree branches can connect to a supported horizontal branch", () => {
  assert.equal(canFruitTreeBranchSurvive({
    east: { kind: "branch", belowKind: "plantable" }
  }), true);
  assert.equal(canFruitTreeBranchSurvive({
    north: { kind: "branch", belowKind: "branch" }
  }), true);
});

test("fruit-tree branches can continue a long sideways branch run", () => {
  assert.equal(canFruitTreeBranchSurvive({
    west: { kind: "branch", belowKind: "other", beyondKind: "branch" }
  }), true);
  assert.equal(canFruitTreeBranchSurvive({
    west: { kind: "branch", belowKind: "other", beyondKind: "other" }
  }), false);
});

test("unloaded or unknown neighbor classifications never count as support", () => {
  assert.equal(canFruitTreeBranchSurvive({
    north: { kind: "unknown", belowKind: "plantable", beyondKind: "branch" },
    down: "unknown"
  }), false);
  assert.equal(canFruitTreeBranchSurvive(null), false);
});

test("branch-grown saplings require a low-stage branch with a horizontal connection", () => {
  assert.equal(canFruitTreeSaplingSurviveOnBranch({
    branchStage: 1, branchConnections: { east: true }
  }), true);
  assert.equal(canFruitTreeSaplingSurviveOnBranch({
    branchStage: 2, branchConnections: { east: true }
  }), false);
  assert.equal(canFruitTreeSaplingSurviveOnBranch({
    branchStage: 1, branchConnections: { up: true }
  }), false);
  assert.equal(canFruitTreeSaplingSurviveOnBranch(null), false);
});

test("TFC splice capacity is three on branches and four on soil", () => {
  assert.equal(getFruitTreeSaplingSpliceCapacity({ onBranch: true }), 3);
  assert.equal(getFruitTreeSaplingSpliceCapacity({ onBranch: false }), 4);
  assert.equal(getFruitTreeSaplingSpliceCapacity(null), 4);
  assert.equal(canSpliceFruitTreeSapling({
    currentCount: 2, onBranch: true, hasSaplingAtTarget: true, knifeInOffhand: true
  }), true);
  assert.equal(canSpliceFruitTreeSapling({
    currentCount: 3, onBranch: true, hasSaplingAtTarget: true, knifeInOffhand: true
  }), false);
  assert.equal(canSpliceFruitTreeSapling({
    currentCount: 3, onBranch: false, hasSaplingAtTarget: true, knifeInOffhand: true
  }), true);
});

test("a fresh sapling can be spliced only into air above a branch with an offhand knife", () => {
  assert.equal(canSpliceFruitTreeSapling({
    onBranch: true, targetIsAir: true, knifeInOffhand: true
  }), true);
  assert.equal(canSpliceFruitTreeSapling({
    onBranch: false, targetIsAir: true, knifeInOffhand: true
  }), false);
  assert.equal(canSpliceFruitTreeSapling({
    onBranch: true, targetIsAir: true, knifeInOffhand: false
  }), false);
  assert.equal(canSpliceFruitTreeSapling(null), false);
});


test("fruit-tree branch state projection emits all six connections and bounded metadata", () => {
  assert.deepEqual(createFruitTreeBranchBlockStates({
    neighbors: {
      north: "branch", east: "other", south: "branch", west: "unknown",
      up: "sapling", down: "plantable"
    },
    branchStage: 2,
    saplingCount: 3
  }), {
    "tfc:branch_north": true,
    "tfc:branch_east": false,
    "tfc:branch_south": true,
    "tfc:branch_west": false,
    "tfc:branch_up": true,
    "tfc:branch_down": true,
    "tfc:branch_stage": 2,
    "tfc:sapling_count": 3,
    "tfc:tree_species": "green_apple"
  });
});

test("fruit-tree branch state projection defaults malformed metadata safely", () => {
  assert.deepEqual(createFruitTreeBranchBlockStates({
    neighbors: null,
    branchStage: 9,
    saplingCount: -1
  }), {
    "tfc:branch_north": false,
    "tfc:branch_east": false,
    "tfc:branch_south": false,
    "tfc:branch_west": false,
    "tfc:branch_up": false,
    "tfc:branch_down": false,
    "tfc:branch_stage": 0,
    "tfc:sapling_count": 0,
    "tfc:tree_species": "green_apple"
  });
  assert.equal(Object.isFrozen(createFruitTreeBranchBlockStates()), true);
});


test("fruit-tree branch state projection carries the species discriminator", () => {
  assert.equal(createFruitTreeBranchBlockStates({ treeSpecies: "olive" })["tfc:tree_species"], "olive");
  assert.equal(createFruitTreeBranchBlockStates({ treeSpecies: "unknown" })["tfc:tree_species"], "green_apple");
});


test("fruit-tree leaf support persists player leaves and requires a known adjacent branch", async () => {
  const { evaluateFruitTreeLeafSupport } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  assert.equal(evaluateFruitTreeLeafSupport({ persistent: true, adjacentBranches: [false, false, false, false, false, false] }), true);
  assert.equal(evaluateFruitTreeLeafSupport({ persistent: false, adjacentBranches: [false, true, false, false, false, false] }), true);
  assert.equal(evaluateFruitTreeLeafSupport({ persistent: false, adjacentBranches: [false, false, false, false, false, false] }), false);
  assert.equal(evaluateFruitTreeLeafSupport({ persistent: false, adjacentBranches: [false, false, null, false, false, false] }), null);
  assert.equal(evaluateFruitTreeLeafSupport({ persistent: false, adjacentBranches: [false, false, false] }), null);
  assert.equal(evaluateFruitTreeLeafSupport(null), null);
});


test("fruit-tree branch growth prioritizes upward growth when the space is valid", async () => {
  const { getFruitTreeBranchGrowthOptions } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  assert.deepEqual(getFruitTreeBranchGrowthOptions({
    branchStage: 1, saplingCount: 3, canGrowUpward: true, branchDirections: ["north", "east"]
  }), { mode: "upward", branchAttempts: 0, directions: [] });
});

test("fruit-tree branch growth branches only below stage two and within sapling count", async () => {
  const { getFruitTreeBranchGrowthOptions } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  assert.deepEqual(getFruitTreeBranchGrowthOptions({
    branchStage: 1, saplingCount: 3, canGrowUpward: false, branchDirections: ["north", "east", "invalid"]
  }), { mode: "branch", branchAttempts: 2, directions: ["north", "east"] });
  assert.deepEqual(getFruitTreeBranchGrowthOptions({
    branchStage: 2, saplingCount: 3, canGrowUpward: false, branchDirections: ["north"]
  }), { mode: "body", branchAttempts: 0, directions: [] });
  assert.deepEqual(getFruitTreeBranchGrowthOptions({
    branchStage: 3, saplingCount: 3, canGrowUpward: true, branchDirections: ["north"]
  }), { mode: "complete", branchAttempts: 0, directions: [] });
});

test("fruit-tree branch growth rejects malformed stage metadata safely", async () => {
  const { getFruitTreeBranchGrowthOptions } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  assert.deepEqual(getFruitTreeBranchGrowthOptions({ branchStage: 4, saplingCount: 1 }), {
    mode: "none", branchAttempts: 0, directions: []
  });
});


test("branch growth planner emits an upward branch only when every vertical check is clear", async () => {
  const { createFruitTreeBranchGrowthPlan } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  const plan = createFruitTreeBranchGrowthPlan({
    origin: { x: 4, y: 10, z: -2 }, branchStage: 1, saplingCount: 2,
    aboveClear: true, aboveTwoClear: true, allNeighborsOfAboveClear: true, belowKind: "branch"
  });
  assert.equal(plan.mode, "upward");
  assert.deepEqual(plan.placements, [
    { x: 4, y: 10, z: -2, role: "body", branchStage: 1 },
    { x: 4, y: 11, z: -2, role: "growing_tip", branchStage: 1 }
  ]);
  assert.equal(Object.isFrozen(plan.placements), true);
  assert.equal(createFruitTreeBranchGrowthPlan({
    origin: { x: 0, y: 0, z: 0 }, branchStage: 1, saplingCount: 2,
    aboveClear: true, aboveTwoClear: false, allNeighborsOfAboveClear: true, belowKind: "branch"
  }).mode, "body");
});

test("branch growth planner caps lateral placements by sapling count minus stage", async () => {
  const { createFruitTreeBranchGrowthPlan } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  const plan = createFruitTreeBranchGrowthPlan({
    origin: { x: 0, y: 5, z: 0 }, branchStage: 1, saplingCount: 3,
    aboveClear: false,
    branchCandidates: [
      { direction: "north", targetClear: true, belowClear: true, sideNeighborsClear: true },
      { direction: "east", targetClear: true, belowClear: true, sideNeighborsClear: true },
      { direction: "south", targetClear: true, belowClear: true, sideNeighborsClear: true },
      { direction: "west", targetClear: true, belowClear: true, sideNeighborsClear: true }
    ]
  });
  assert.equal(plan.mode, "branch");
  assert.equal(plan.placements.length, 2);
  assert.deepEqual(plan.placements.map(p => p.branchStage), [2, 2]);
});

test("branch growth planner rejects incomplete positions and malformed candidates", async () => {
  const { createFruitTreeBranchGrowthPlan } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  assert.deepEqual(createFruitTreeBranchGrowthPlan({ branchStage: 0, saplingCount: 1 }).placements, []);
  assert.equal(createFruitTreeBranchGrowthPlan({
    origin: { x: 0, y: 0, z: 0 }, branchStage: 4, saplingCount: 1
  }).mode, "none");
});


test("branch growth planner distinguishes static body from the next growing tip", async () => {
  const { createFruitTreeBranchGrowthPlan } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  const plan = createFruitTreeBranchGrowthPlan({
    origin: { x: 0, y: 0, z: 0 }, branchStage: 0, saplingCount: 2,
    aboveClear: false,
    branchCandidates: [
      { direction: "east", targetClear: true, belowClear: true, sideNeighborsClear: true, doubleTargetClear: true }
    ]
  });
  assert.deepEqual(plan.placements, [
    { x: 1, y: 0, z: 0, role: "body", branchStage: 1 },
    { x: 2, y: 0, z: 0, role: "growing_tip", branchStage: 1 }
  ]);
});


test("fruit tree branch growth clock accumulates safely and preserves its stem position", async () => {
  const {
    createFruitTreeBranchGrowthState,
    advanceFruitTreeBranchGrowthState,
    resetFruitTreeBranchGrowthState
  } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  const initial = createFruitTreeBranchGrowthState({
    ticksSinceUpdate: 2400, stemPos: { x: 12, y: 64, z: -8 }
  });
  assert.deepEqual(initial, { ticksSinceUpdate: 2400, stemPos: { x: 12, y: 64, z: -8 } });
  const advanced = advanceFruitTreeBranchGrowthState(initial, 1200);
  assert.deepEqual(advanced, { ticksSinceUpdate: 3600, stemPos: { x: 12, y: 64, z: -8 } });
  assert.deepEqual(resetFruitTreeBranchGrowthState(advanced), {
    ticksSinceUpdate: 0, stemPos: { x: 12, y: 64, z: -8 }
  });
});

test("fruit tree branch growth clock rejects invalid elapsed values and coordinates", async () => {
  const {
    createFruitTreeBranchGrowthState,
    advanceFruitTreeBranchGrowthState
  } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  assert.deepEqual(createFruitTreeBranchGrowthState({
    ticksSinceUpdate: -5, stemPos: { x: NaN, y: 1, z: 2 }
  }), { ticksSinceUpdate: 0, stemPos: null });
  assert.equal(advanceFruitTreeBranchGrowthState({ ticksSinceUpdate: 50 }, -100).ticksSinceUpdate, 50);
});


test("fruit tree growth clock consumes full cycles and retains the remainder", async () => {
  const { consumeFruitTreeBranchGrowthCycles } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  const result = consumeFruitTreeBranchGrowthCycles({
    ticksSinceUpdate: 7250, stemPos: { x: 1, y: 70, z: 2 }
  }, 2400);
  assert.equal(result.cycles, 3);
  assert.deepEqual(result.state, {
    ticksSinceUpdate: 50, stemPos: { x: 1, y: 70, z: 2 }
  });
});

test("fruit tree growth cycle consumption safely handles invalid intervals", async () => {
  const { consumeFruitTreeBranchGrowthCycles } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  const input = { ticksSinceUpdate: 500, stemPos: { x: 0, y: 64, z: 0 } };
  assert.equal(consumeFruitTreeBranchGrowthCycles(input, 0).cycles, 0);
  assert.equal(consumeFruitTreeBranchGrowthCycles(input, -10).state.ticksSinceUpdate, 500);
  assert.equal(consumeFruitTreeBranchGrowthCycles(input, NaN).cycles, 0);
});


test("fruit tree branch default growth interval matches TFC 1.21.x server config", async () => {
  const { FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  assert.equal(FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS, 144_000);
});


test("fruit-tree branch climate gate matches inclusive TFC hydration and temperature bounds", async () => {
  const { evaluateFruitTreeBranchClimate } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  const range = { minHydration: 25, maxHydration: 80, minTemperature: -5, maxTemperature: 28 };
  assert.deepEqual(evaluateFruitTreeBranchClimate({ hydration: 25, temperature: -5, range }), { status: "grow", resetGrowthCounter: false });
  assert.deepEqual(evaluateFruitTreeBranchClimate({ hydration: 80, temperature: 28, range }), { status: "grow", resetGrowthCounter: false });
  assert.deepEqual(evaluateFruitTreeBranchClimate({ hydration: 24, temperature: 10, range }), { status: "reset", resetGrowthCounter: true });
  assert.deepEqual(evaluateFruitTreeBranchClimate({ hydration: 50, temperature: 28.1, range }), { status: "reset", resetGrowthCounter: true });
});

test("fruit-tree branch climate gate defers unknown samples and lets natural branches bypass", async () => {
  const { evaluateFruitTreeBranchClimate } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  assert.deepEqual(evaluateFruitTreeBranchClimate({ hydration: null, temperature: 12, range: {} }), { status: "defer", resetGrowthCounter: false });
  assert.deepEqual(evaluateFruitTreeBranchClimate({ natural: true }), { status: "grow", resetGrowthCounter: false });
});

test("fruit tree branch stage is horizontal Manhattan distance from the stem", async () => {
  const { getFruitTreeBranchStageFromStem } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  assert.equal(getFruitTreeBranchStageFromStem({x:10,y:64,z:10},{x:10,y:64,z:10}),0);
  assert.equal(getFruitTreeBranchStageFromStem({x:11,y:64,z:10},{x:10,y:64,z:10}),1);
  assert.equal(getFruitTreeBranchStageFromStem({x:12,y:64,z:11},{x:10,y:64,z:10}),3);
  assert.equal(getFruitTreeBranchStageFromStem({x:20,y:64,z:10},{x:10,y:64,z:10}),3);
  assert.equal(getFruitTreeBranchStageFromStem({x:10,y:65,z:10},{x:10,y:64,z:10}),0);
  assert.equal(getFruitTreeBranchStageFromStem({x:12,y:67,z:11},{x:10,y:64,z:10}),3);
  assert.equal(getFruitTreeBranchStageFromStem({x:11,z:10},{x:10,z:10}),1);
  assert.equal(getFruitTreeBranchStageFromStem({x:"bad",y:64,z:10},{x:10,y:64,z:10}),null);
});


test("branch growth cycle readiness waits for valid climate before consuming ticks", async () => {
  const { evaluateFruitTreeBranchGrowthCycle } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  const growthState = { ticksSinceUpdate: 2500, stemPos: { x: 4, y: 70, z: 8 } };
  const range = { minHydration: 20, maxHydration: 80, minTemperature: -5, maxTemperature: 30 };
  assert.deepEqual(evaluateFruitTreeBranchGrowthCycle({
    growthState, hydration: null, temperature: 12, range, growthIntervalTicks: 1000
  }), { status: "defer", cycles: 0, state: growthState });
  assert.deepEqual(evaluateFruitTreeBranchGrowthCycle({
    growthState, hydration: 10, temperature: 12, range, growthIntervalTicks: 1000
  }), { status: "reset", cycles: 0, state: { ticksSinceUpdate: 0, stemPos: growthState.stemPos } });
  assert.deepEqual(evaluateFruitTreeBranchGrowthCycle({
    growthState, hydration: 50, temperature: 12, range, growthIntervalTicks: 1000
  }), { status: "ready", cycles: 2, state: { ticksSinceUpdate: 500, stemPos: growthState.stemPos } });
  assert.deepEqual(evaluateFruitTreeBranchGrowthCycle({
    growthState, hydration: 50, temperature: 12, range, growthIntervalTicks: 1000, natural: true
  }), { status: "ready", cycles: 2, state: { ticksSinceUpdate: 500, stemPos: growthState.stemPos } });
});


test("fruit tree branch growth interval matches TFC 1.21.x default player-tick configuration", async () => {
  const { FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS, FRUIT_TREE_BRANCH_CALENDAR_TICKS_PER_DAY } = await import("../packs/behavior_pack/scripts/core/fruit-tree-branch-service.mjs");
  assert.equal(FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS, 144000);
  assert.equal(FRUIT_TREE_BRANCH_CALENDAR_TICKS_PER_DAY, 24000);
});


test("mature fruit saplings preserve TFC ground and branch initial states", () => {
  assert.deepEqual(createFruitTreeSaplingMatureBranchState({ onBranch: true, randomValue: 0.9 }), { branchStage: 1, saplingCount: 3 });
  assert.deepEqual(createFruitTreeSaplingMatureBranchState({ onBranch: false, randomValue: 0.2 }), { branchStage: 0, saplingCount: 2 });
  assert.deepEqual(createFruitTreeSaplingMatureBranchState({ onBranch: false, randomValue: 0.8 }), { branchStage: 0, saplingCount: 1 });
  assert.deepEqual(createFruitTreeSaplingMatureBranchState(null), { branchStage: 0, saplingCount: 1 });
});

test("fruit-tree saplings survive on vanilla dirt, TFC farmland, and TFC clay tag members", () => {
  for (const soilBlockId of [
    "minecraft:dirt", "minecraft:grass_block", "minecraft:farmland", "minecraft:mud",
    "tfc:farmland/entisol", "tfc:farmland/mollisol",
    "tfc:clay/entisol", "tfc:clay_grass/podzol", "tfc:clay_duff/alfisol",
    "tfc:dirt/entisol", "tfc:rooted_dirt/aridisol", "tfc:duff/oxisol",
    "tfc:coarse_dirt/fluvisol", "tfc:grass/andisol", "tfc:mud/podzol",
    "tfc:kaolin_clay_grass", "tfc:white_kaolin_clay",
    "tfc:pink_kaolin_clay", "tfc:red_kaolin_clay"
  ]) assert.equal(canFruitTreeSaplingSurviveOnSoil({ soilBlockId }), true, soilBlockId);
  for (const soilBlockId of [
    "minecraft:coarse_dirt", "minecraft:rooted_dirt", "minecraft:podzol",
    "minecraft:mycelium", "tfc:clay/kaolin",
    "minecraft:sand", "minecraft:stone", "minecraft:water", null, undefined
  ]) {
    assert.equal(canFruitTreeSaplingSurviveOnSoil({ soilBlockId }), false, String(soilBlockId));
  }
});
