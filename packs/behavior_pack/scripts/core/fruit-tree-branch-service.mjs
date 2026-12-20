// Pure parity helpers for TFC fruit-tree pipe branches and sapling splicing.
// Callers classify neighboring Bedrock blocks; this module never queries the world.
export const FRUIT_TREE_BRANCH_DIRECTIONS = Object.freeze(["north", "east", "south", "west"]);
export const FRUIT_TREE_BRANCH_VERTICAL_DIRECTIONS = Object.freeze(["up", "down"]);
export const FRUIT_TREE_SPECIES = Object.freeze(["cherry", "green_apple", "lemon", "olive", "orange", "peach", "plum", "red_apple"]);
// TFC 1.21.x ServerConfig default: 5 * PLAYER_TICKS_IN_DEFAULT_DAY (24h * 60m * 20t).
// PLAYER_TICKS_IN_DEFAULT_HOUR = 60 * 20 = 1,200; 24 hours gives 28,800 ticks, so the default interval is 144,000 ticks.
export const FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS = 5 * 24 * 60 * 20;
// TFC calendar ticks use 1,000 ticks per hour, 24 hours per day.
export const FRUIT_TREE_BRANCH_CALENDAR_TICKS_PER_DAY = 1000 * 24;

const KINDS = new Set(["branch", "sapling", "plantable", "other", "unknown"]);
const recordOf = value => value && typeof value === "object" ? value : {};

function kindOf(value) {
  return KINDS.has(value) ? value : "unknown";
}

function neighborOf(value) {
  if (typeof value === "string") return { kind: kindOf(value), belowKind: "unknown", beyondKind: "unknown" };
  const neighbor = recordOf(value);
  return {
    kind: kindOf(neighbor.kind),
    belowKind: kindOf(neighbor.belowKind),
    beyondKind: kindOf(neighbor.beyondKind)
  };
}

export function getFruitTreeBranchConnections(input = {}) {
  const neighbors = recordOf(input);
  const horizontal = {};
  for (const direction of FRUIT_TREE_BRANCH_DIRECTIONS) {
    horizontal[direction] = neighborOf(neighbors[direction]).kind === "branch";
  }
  return Object.freeze({
    ...horizontal,
    up: ["branch", "sapling"].includes(kindOf(neighbors.up)),
    down: ["branch", "plantable"].includes(kindOf(neighbors.down))
  });
}

/**
 * Mirrors PipePlantBlock.canSurvive for FruitTreeBranchBlock:
 * a branch may rest on a plantable/branch block, or connect horizontally to
 * a branch that has support below, or continue two blocks sideways.
 */
export function canFruitTreeBranchSurvive(input = {}) {
  const neighbors = recordOf(input);
  if (["branch", "plantable"].includes(kindOf(neighbors.down))) return true;
  for (const direction of FRUIT_TREE_BRANCH_DIRECTIONS) {
    const adjacent = neighborOf(neighbors[direction]);
    if (adjacent.kind !== "branch") continue;
    if (["branch", "plantable"].includes(adjacent.belowKind)) return true;
    if (adjacent.beyondKind === "branch") return true;
  }
  return false;
}

const FRUIT_TREE_SAPLING_PLANTABLE_SOILS = new Set([
  "minecraft:dirt",
  "minecraft:grass_block",
  "minecraft:farmland",
  "minecraft:mud",
  "tfc:farmland/entisol",
  "tfc:clay/entisol",
  "tfc:clay_grass/entisol",
  "tfc:clay_duff/entisol",
  "tfc:dirt/entisol",
  "tfc:rooted_dirt/entisol",
  "tfc:duff/entisol",
  "tfc:coarse_dirt/entisol",
  "tfc:grass/entisol",
  "tfc:mud/entisol",
  "tfc:farmland/aridisol",
  "tfc:clay/aridisol",
  "tfc:clay_grass/aridisol",
  "tfc:clay_duff/aridisol",
  "tfc:dirt/aridisol",
  "tfc:rooted_dirt/aridisol",
  "tfc:duff/aridisol",
  "tfc:coarse_dirt/aridisol",
  "tfc:grass/aridisol",
  "tfc:mud/aridisol",
  "tfc:farmland/oxisol",
  "tfc:clay/oxisol",
  "tfc:clay_grass/oxisol",
  "tfc:clay_duff/oxisol",
  "tfc:dirt/oxisol",
  "tfc:rooted_dirt/oxisol",
  "tfc:duff/oxisol",
  "tfc:coarse_dirt/oxisol",
  "tfc:grass/oxisol",
  "tfc:mud/oxisol",
  "tfc:farmland/fluvisol",
  "tfc:clay/fluvisol",
  "tfc:clay_grass/fluvisol",
  "tfc:clay_duff/fluvisol",
  "tfc:dirt/fluvisol",
  "tfc:rooted_dirt/fluvisol",
  "tfc:duff/fluvisol",
  "tfc:coarse_dirt/fluvisol",
  "tfc:grass/fluvisol",
  "tfc:mud/fluvisol",
  "tfc:farmland/andisol",
  "tfc:clay/andisol",
  "tfc:clay_grass/andisol",
  "tfc:clay_duff/andisol",
  "tfc:dirt/andisol",
  "tfc:rooted_dirt/andisol",
  "tfc:duff/andisol",
  "tfc:coarse_dirt/andisol",
  "tfc:grass/andisol",
  "tfc:mud/andisol",
  "tfc:farmland/podzol",
  "tfc:clay/podzol",
  "tfc:clay_grass/podzol",
  "tfc:clay_duff/podzol",
  "tfc:dirt/podzol",
  "tfc:rooted_dirt/podzol",
  "tfc:duff/podzol",
  "tfc:coarse_dirt/podzol",
  "tfc:grass/podzol",
  "tfc:mud/podzol",
  "tfc:farmland/alfisol",
  "tfc:clay/alfisol",
  "tfc:clay_grass/alfisol",
  "tfc:clay_duff/alfisol",
  "tfc:dirt/alfisol",
  "tfc:rooted_dirt/alfisol",
  "tfc:duff/alfisol",
  "tfc:coarse_dirt/alfisol",
  "tfc:grass/alfisol",
  "tfc:mud/alfisol",
  "tfc:farmland/mollisol",
  "tfc:clay/mollisol",
  "tfc:clay_grass/mollisol",
  "tfc:clay_duff/mollisol",
  "tfc:dirt/mollisol",
  "tfc:rooted_dirt/mollisol",
  "tfc:duff/mollisol",
  "tfc:coarse_dirt/mollisol",
  "tfc:grass/mollisol",
  "tfc:mud/mollisol",
  "tfc:kaolin_clay_grass",
  "tfc:white_kaolin_clay",
  "tfc:pink_kaolin_clay",
  "tfc:red_kaolin_clay"
]);

/** Mirrors FruitTreeSaplingBlock.canSurvive after its special branch case. */
export function canFruitTreeSaplingSurviveOnSoil(input = {}) {
  const soilBlockId = recordOf(input).soilBlockId;
  return typeof soilBlockId === "string" && FRUIT_TREE_SAPLING_PLANTABLE_SOILS.has(soilBlockId);
}

export function canFruitTreeSaplingSurviveOnBranch(input = {}) {
  const { branchStage, branchConnections } = recordOf(input);
  if (!Number.isInteger(branchStage) || branchStage < 0 || branchStage > 3) return false;
  if (branchStage > 1 || !branchConnections || typeof branchConnections !== "object") return false;
  return FRUIT_TREE_BRANCH_DIRECTIONS.some(direction => branchConnections[direction] === true);
}

/**
 * Initial branch state created when a mature fruit sapling becomes a branch.
 * TFC uses three saplings and stage 1 for a sapling planted on an existing
 * fruit branch; ground saplings start at stage 0 with a 50% chance of count 2.
 */
export function createFruitTreeSaplingMatureBranchState(input = {}) {
  const data = recordOf(input);
  if (data.onBranch === true) return Object.freeze({ branchStage: 1, saplingCount: 3 });
  const randomValue = Number.isFinite(data.randomValue) ? data.randomValue : 0.5;
  return Object.freeze({ branchStage: 0, saplingCount: randomValue < 0.5 ? 2 : 1 });
}

export function getFruitTreeSaplingSpliceCapacity(input = {}) {
  return recordOf(input).onBranch === true ? 3 : 4;
}

/** Mirrors TFC maySplice: an existing sapling stack can be increased, or a new
 * sapling can be placed only into air directly above a branch. */
export function canSpliceFruitTreeSapling(input = {}) {
  const {
    currentCount = 0,
    onBranch = false,
    hasSaplingAtTarget = false,
    targetIsAir = false,
    knifeInOffhand = false
  } = recordOf(input);
  if (knifeInOffhand !== true || !Number.isInteger(currentCount) || currentCount < 0) return false;
  if (hasSaplingAtTarget === true) {
    return currentCount < getFruitTreeSaplingSpliceCapacity({ onBranch });
  }
  return onBranch === true && targetIsAir === true;
}


/**
 * Projects classified neighbors and persisted branch metadata into Bedrock
 * custom block-state values. This stays pure so callers can validate the
 * complete state object before writing it to a live block.
 */
export function createFruitTreeBranchBlockStates(input = {}) {
  const data = recordOf(input);
  const connections = getFruitTreeBranchConnections(data.neighbors);
  const stage = Number.isInteger(data.branchStage) && data.branchStage >= 0 && data.branchStage <= 3
    ? data.branchStage
    : 0;
  const saplingCount = Number.isInteger(data.saplingCount) && data.saplingCount >= 0 && data.saplingCount <= 3
    ? data.saplingCount
    : 0;
  const treeSpecies = FRUIT_TREE_SPECIES.includes(data.treeSpecies) ? data.treeSpecies : "green_apple";
  return Object.freeze({
    "tfc:branch_north": connections.north,
    "tfc:branch_east": connections.east,
    "tfc:branch_south": connections.south,
    "tfc:branch_west": connections.west,
    "tfc:branch_up": connections.up,
    "tfc:branch_down": connections.down,
    "tfc:branch_stage": stage,
    "tfc:sapling_count": saplingCount,
    "tfc:tree_species": treeSpecies
  });
}


/**
 * TFC fruit leaves remain only when directly adjacent to a fruit-tree branch.
 * Player-placed leaves are persistent. A null neighbor read means "unknown",
 * so callers can defer rather than deleting a leaf on an incomplete sample.
 */
export function evaluateFruitTreeLeafSupport(input = {}) {
  const data = recordOf(input);
  if (data.persistent === true) return true;
  if (!Array.isArray(data.adjacentBranches) || data.adjacentBranches.length !== 6) return null;
  if (data.adjacentBranches.some(value => value === true)) return true;
  if (data.adjacentBranches.some(value => value !== false)) return null;
  return false;
}


/**
 * Classifies the next growth mode for a TFC growing branch.
 * The caller supplies world-space feasibility checks; this helper keeps the
 * stage/sapling-count rules deterministic and independent of the Bedrock API.
 */
export function getFruitTreeBranchGrowthOptions(input = {}) {
  const data = recordOf(input);
  const stage = Number.isInteger(data.branchStage) ? data.branchStage : -1;
  const saplings = Number.isInteger(data.saplingCount) ? data.saplingCount : 0;
  if (stage < 0 || stage > 3 || saplings < 0) {
    return Object.freeze({ mode: "none", branchAttempts: 0, directions: Object.freeze([]) });
  }
  if (stage >= 3) {
    return Object.freeze({ mode: "complete", branchAttempts: 0, directions: Object.freeze([]) });
  }
  if (data.canGrowUpward === true) {
    return Object.freeze({ mode: "upward", branchAttempts: 0, directions: Object.freeze([]) });
  }
  if (stage >= 2) {
    return Object.freeze({ mode: "body", branchAttempts: 0, directions: Object.freeze([]) });
  }
  const directions = Array.isArray(data.branchDirections)
    ? FRUIT_TREE_BRANCH_DIRECTIONS.filter(direction => data.branchDirections.includes(direction))
    : [];
  return Object.freeze({
    mode: directions.length > 0 ? "branch" : "body",
    branchAttempts: Math.min(directions.length, Math.max(0, saplings - stage)),
    directions: Object.freeze(directions)
  });
}


/**
 * Creates an immutable, world-independent placement plan for one growth cycle.
 * The caller must sample all target cells and pass only verified clear spaces.
 * TFC grows upward when the vertical path is clear; otherwise stages 0-1 may
 * branch horizontally, with the number of attempts bounded by sapling count.
 */
export function createFruitTreeBranchGrowthPlan(input = {}) {
  const data = recordOf(input);
  const stage = Number.isInteger(data.branchStage) ? data.branchStage : -1;
  const saplings = Number.isInteger(data.saplingCount) ? data.saplingCount : -1;
  const origin = recordOf(data.origin);
  if (![origin.x, origin.y, origin.z].every(Number.isFinite) ||
      stage < 0 || stage > 3 || saplings < 0 || saplings > 3) {
    return Object.freeze({ mode: "none", placements: Object.freeze([]) });
  }
  const originPos = Object.freeze({ x: origin.x, y: origin.y, z: origin.z });
  if (stage >= 3) return Object.freeze({ mode: "complete", placements: Object.freeze([]) });

  const clear = value => value === true;
  if (clear(data.aboveClear) && clear(data.aboveTwoClear) &&
      data.allNeighborsOfAboveClear === true &&
      (data.belowKind === "plantable" || data.belowKind === "other" || data.belowKind === "branch")) {
    return Object.freeze({
      mode: "upward",
      placements: Object.freeze([
        Object.freeze({ ...originPos, role: "body", branchStage: stage }),
        Object.freeze({ x: origin.x, y: origin.y + 1, z: origin.z, role: "growing_tip", branchStage: stage })
      ])
    });
  }

  if (stage >= 2 || !Array.isArray(data.branchCandidates)) {
    return Object.freeze({ mode: "body", placements: Object.freeze([]) });
  }
  const candidates = data.branchCandidates.filter(candidate =>
    candidate && FRUIT_TREE_BRANCH_DIRECTIONS.includes(candidate.direction) &&
    clear(candidate.targetClear) && clear(candidate.belowClear) &&
    clear(candidate.sideNeighborsClear)
  );
  const attempts = Math.min(candidates.length, Math.max(0, saplings - stage));
  const placements = [];
  for (const candidate of candidates.slice(0, attempts)) {
    const offset = {
      north: [0, 0, -1], east: [1, 0, 0],
      south: [0, 0, 1], west: [-1, 0, 0]
    }[candidate.direction];
    const child = {
      x: origin.x + offset[0], y: origin.y, z: origin.z + offset[2],
      role: "growing_tip", branchStage: stage + 1
    };
    if (candidate.doubleTargetClear === true) {
      const second = {
        x: origin.x + offset[0] * 2, y: origin.y, z: origin.z + offset[2] * 2,
        role: "growing_tip", branchStage: stage + 1
      };
      placements.push(Object.freeze({ ...child, role: "body" }), Object.freeze(second));
    } else {
      placements.push(Object.freeze(child));
    }
  }
  return Object.freeze({
    mode: placements.length ? "branch" : "body",
    placements: Object.freeze(placements)
  });
}


/** Persistent per-branch growth clock and optional tree-root coordinates. */
export function createFruitTreeBranchGrowthState(input = {}) {
  const data = recordOf(input);
  const ticks = Number.isFinite(data.ticksSinceUpdate) && data.ticksSinceUpdate >= 0
    ? Math.floor(data.ticksSinceUpdate) : 0;
  const stem = recordOf(data.stemPos);
  const stemPos = [stem.x, stem.y, stem.z].every(Number.isFinite)
    ? Object.freeze({ x: Math.floor(stem.x), y: Math.floor(stem.y), z: Math.floor(stem.z) })
    : null;
  return Object.freeze({ ticksSinceUpdate: ticks, stemPos });
}

export function advanceFruitTreeBranchGrowthState(input = {}, elapsedTicks = 0) {
  const state = createFruitTreeBranchGrowthState(input);
  const delta = Number.isFinite(elapsedTicks) && elapsedTicks > 0 ? Math.floor(elapsedTicks) : 0;
  return createFruitTreeBranchGrowthState({
    ticksSinceUpdate: Math.min(Number.MAX_SAFE_INTEGER, state.ticksSinceUpdate + delta),
    stemPos: state.stemPos
  });
}

export function resetFruitTreeBranchGrowthState(input = {}) {
  const state = createFruitTreeBranchGrowthState(input);
  return createFruitTreeBranchGrowthState({ ticksSinceUpdate: 0, stemPos: state.stemPos });
}


/**
 * Converts accumulated branch ticks into complete growth cycles while keeping
 * the remainder. The caller supplies the configured interval; no game-world
 * assumptions or climate policy are embedded here.
 */
export function consumeFruitTreeBranchGrowthCycles(input = {}, growthIntervalTicks = 1) {
  const state = createFruitTreeBranchGrowthState(input);
  if (!Number.isFinite(growthIntervalTicks) || growthIntervalTicks <= 0) {
    return Object.freeze({ cycles: 0, state });
  }
  const interval = Math.max(1, Math.floor(growthIntervalTicks));
  const cycles = Math.floor(state.ticksSinceUpdate / interval);
  return Object.freeze({
    cycles,
    state: createFruitTreeBranchGrowthState({
      ticksSinceUpdate: state.ticksSinceUpdate - cycles * interval,
      stemPos: state.stemPos
    })
  });
}


/**
 * Mirrors GrowingFruitTreeBranchBlock.randomTick climate gating.
 * Unknown samples defer safely; natural branches bypass the climate gate.
 */
export function evaluateFruitTreeBranchClimate(input = {}) {
  const data = recordOf(input);
  if (data.natural === true) return Object.freeze({ status: "grow", resetGrowthCounter: false });
  const range = recordOf(data.range);
  const values = [data.hydration, data.temperature, range.minHydration, range.maxHydration, range.minTemperature, range.maxTemperature];
  if (!Number.isFinite(data.hydration) || !Number.isFinite(data.temperature) ||
      !Number.isInteger(range.minHydration) || !Number.isInteger(range.maxHydration) ||
      typeof range.minTemperature !== "number" || Number.isNaN(range.minTemperature) ||
      typeof range.maxTemperature !== "number" || Number.isNaN(range.maxTemperature) ||
      values.some(value => value === undefined || value === null)) {
    return Object.freeze({ status: "defer", resetGrowthCounter: false });
  }
  const suitable = data.hydration >= range.minHydration && data.hydration <= range.maxHydration &&
    data.temperature >= range.minTemperature && data.temperature <= range.maxTemperature;
  return suitable
    ? Object.freeze({ status: "grow", resetGrowthCounter: false })
    : Object.freeze({ status: "reset", resetGrowthCounter: true });
}

/** TFC branch stage is horizontal Manhattan distance from its stem, capped at 3. */
export function getFruitTreeBranchStageFromStem(position = {}, stemPosition = {}) {
  const p = recordOf(position), stem = recordOf(stemPosition);
  if (![p.x,p.z,stem.x,stem.z].every(Number.isFinite)) return null;
  // Branch stage measures horizontal distance only; canopy height is irrelevant.
  return Math.min(3, Math.abs(p.x-stem.x)+Math.abs(p.z-stem.z));
}


/**
 * Applies climate gating before consuming elapsed growth cycles.
 * A deferred climate sample never consumes time; unsuitable climate resets it.
 */
export function evaluateFruitTreeBranchGrowthCycle(input = {}) {
  const data = recordOf(input);
  const state = createFruitTreeBranchGrowthState(data.growthState);
  const climate = evaluateFruitTreeBranchClimate({
    hydration: data.hydration,
    temperature: data.temperature,
    range: data.range,
    natural: data.natural === true
  });
  if (climate.status === "defer") {
    return Object.freeze({ status: "defer", cycles: 0, state });
  }
  if (climate.resetGrowthCounter) {
    return Object.freeze({ status: "reset", cycles: 0, state: resetFruitTreeBranchGrowthState(state) });
  }
  const consumed = consumeFruitTreeBranchGrowthCycles(state, data.growthIntervalTicks);
  return Object.freeze({ status: "ready", cycles: consumed.cycles, state: consumed.state });
}
