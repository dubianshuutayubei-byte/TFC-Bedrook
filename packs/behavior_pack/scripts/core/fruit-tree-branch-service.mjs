// Pure parity helpers for TFC fruit-tree pipe branches and sapling splicing.
// Callers classify neighboring Bedrock blocks; this module never queries the world.
export const FRUIT_TREE_BRANCH_DIRECTIONS = Object.freeze(["north", "east", "south", "west"]);
export const FRUIT_TREE_BRANCH_VERTICAL_DIRECTIONS = Object.freeze(["up", "down"]);

const HORIZONTAL = new Set(FRUIT_TREE_BRANCH_DIRECTIONS);
const KINDS = new Set(["branch", "sapling", "plantable", "other", "unknown"]);

function kindOf(value) {
  return KINDS.has(value) ? value : "unknown";
}

function neighborOf(value) {
  if (typeof value === "string") return { kind: kindOf(value), belowKind: "unknown", beyondKind: "unknown" };
  if (!value || typeof value !== "object") return { kind: "unknown", belowKind: "unknown", beyondKind: "unknown" };
  return {
    kind: kindOf(value.kind),
    belowKind: kindOf(value.belowKind),
    beyondKind: kindOf(value.beyondKind)
  };
}

export function getFruitTreeBranchConnections(neighbors = {}) {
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
export function canFruitTreeBranchSurvive(neighbors = {}) {
  if (["branch", "plantable"].includes(kindOf(neighbors.down))) return true;
  for (const direction of FRUIT_TREE_BRANCH_DIRECTIONS) {
    const adjacent = neighborOf(neighbors[direction]);
    if (adjacent.kind !== "branch") continue;
    if (["branch", "plantable"].includes(adjacent.belowKind)) return true;
    if (adjacent.beyondKind === "branch") return true;
  }
  return false;
}

export function canFruitTreeSaplingSurviveOnBranch({ branchStage, branchConnections } = {}) {
  if (!Number.isInteger(branchStage) || branchStage < 0 || branchStage > 3) return false;
  if (branchStage > 1 || !branchConnections || typeof branchConnections !== "object") return false;
  return FRUIT_TREE_BRANCH_DIRECTIONS.some(direction => branchConnections[direction] === true);
}

export function getFruitTreeSaplingSpliceCapacity({ onBranch = false } = {}) {
  return onBranch === true ? 3 : 4;
}

/** Mirrors TFC maySplice: an existing sapling stack can be increased, or a new
 * sapling can be placed only into air directly above a branch. */
export function canSpliceFruitTreeSapling({
  currentCount = 0,
  onBranch = false,
  hasSaplingAtTarget = false,
  targetIsAir = false,
  knifeInOffhand = false
} = {}) {
  if (knifeInOffhand !== true || !Number.isInteger(currentCount) || currentCount < 0) return false;
  if (hasSaplingAtTarget === true) {
    return currentCount < getFruitTreeSaplingSpliceCapacity({ onBranch });
  }
  return onBranch === true && targetIsAir === true;
}
