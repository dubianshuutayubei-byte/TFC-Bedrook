// Deterministic, species-aware canopy layouts for TFC fruit trees.
// Coordinates are relative to the sapling; y=0 is replaced by the trunk base.
const TREE_SHAPES = Object.freeze({
  cherry: { width: 2, upper: 2, tall: true, sparse: false },
  green_apple: { width: 2, upper: 1, tall: false, sparse: false },
  lemon: { width: 2, upper: 2, tall: true, sparse: false },
  olive: { width: 1, upper: 1, tall: false, sparse: true },
  orange: { width: 2, upper: 2, tall: true, sparse: false },
  peach: { width: 2, upper: 1, tall: false, sparse: false },
  plum: { width: 2, upper: 2, tall: false, sparse: false },
  red_apple: { width: 2, upper: 1, tall: false, sparse: false }
});

export function getFruitTreeStructureLayout(treeId = "green_apple") {
  const shape = TREE_SHAPES[treeId];
  if (!shape) throw new RangeError("Unknown fruit tree species: " + treeId);
  const { width, upper, tall, sparse } = shape;
  // A continuous central trunk reaches the top canopy layer.
  const trunk = Array.from({ length: 6 }, (_, y) => ({ x: 0, y, z: 0 }));
  // Each canopy layer has four connected arms so every leaf can touch a branch.
  const branches = [3, 4, 5].flatMap(y => [
    { x: -width, y, z: 0 },
    { x: width, y, z: 0 },
    { x: 0, y, z: -width },
    { x: 0, y, z: width }
  ]);
  const logKeys = new Set([...trunk, ...branches].map(p => p.x + "," + p.y + "," + p.z));
  const leaves = [];
  const addLayer = (y, radius, predicate = () => true) => {
    for (let x = -radius; x <= radius; x++) {
      for (let z = -radius; z <= radius; z++) {
        const key = x + "," + y + "," + z;
        if (predicate(x, z) && !logKeys.has(key)) leaves.push({ x, y, z });
      }
    }
  };
  addLayer(3, width, (x, z) => Math.abs(x) + Math.abs(z) <= width + 1 && (!sparse || (Math.abs(x) + Math.abs(z)) % 2 === 0));
  addLayer(4, width, (x, z) => Math.abs(x) + Math.abs(z) <= width + 1 && (!sparse || (x === 0 || z === 0 || Math.abs(x) + Math.abs(z) === 2)));
  addLayer(5, upper, (x, z) => Math.abs(x) + Math.abs(z) <= upper + 1 && (!sparse || x === 0 || z === 0));
  if (tall) addLayer(6, 1, (x, z) => Math.abs(x) + Math.abs(z) <= 1);
  return { trunk, branches, leaves };
}

/**
 * Produces a connected branch-block layout for all fruit tree species.
 * Horizontal arms are filled from the central trunk at each canopy layer.
 */
export function getFruitTreeBranchPlacementPlan(treeId = "green_apple") {
  const layout = getFruitTreeStructureLayout(treeId);
  const branchPositions = [...layout.trunk];
  for (const endpoint of layout.branches) {
    const distance = Math.max(Math.abs(endpoint.x), Math.abs(endpoint.z));
    const stepX = Math.sign(endpoint.x);
    const stepZ = Math.sign(endpoint.z);
    for (let step = 1; step <= distance; step++) {
      branchPositions.push({ x: stepX * step, y: endpoint.y, z: stepZ * step });
    }
  }
  const seen = new Set();
  for (const position of branchPositions) {
    const key = position.x + "," + position.y + "," + position.z;
    if (seen.has(key)) throw new Error("Duplicate fruit tree branch position: " + key);
    seen.add(key);
  }
  const branches = branchPositions.map(position => {
    const branchStage = Math.min(3, Math.abs(position.x) + Math.abs(position.z));
    const outwardX = Math.sign(position.x);
    const outwardZ = Math.sign(position.z);
    const hasOutwardBranch = (outwardX !== 0 || outwardZ !== 0) &&
      seen.has((position.x + outwardX) + "," + position.y + "," + (position.z + outwardZ));
    const hasBranchAbove = seen.has(position.x + "," + (position.y + 1) + "," + position.z);
    const branchRole = branchStage > 0 && branchStage < 3 && !hasOutwardBranch && !hasBranchAbove
      ? "growing_tip" : "body";
    return Object.freeze({
      ...position,
      type: "tfc:fruit_tree_branch",
      treeId,
      branchStage,
      branchRole,
      saplingCount: 0,
      treeSpecies: treeId
    });
  });
  const leaves = layout.leaves
    .filter(position => !seen.has(position.x + "," + position.y + "," + position.z))
    .map(position => Object.freeze({ ...position, type: "tfc:plant/" + treeId + "_leaves" }));
  return Object.freeze({
    treeId,
    branches: Object.freeze(branches),
    leaves: Object.freeze(leaves)
  });
}
