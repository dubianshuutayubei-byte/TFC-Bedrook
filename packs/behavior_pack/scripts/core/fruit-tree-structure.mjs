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
  const trunk = Array.from({ length: 4 }, (_, y) => ({ x: 0, y, z: 0 }));
  const branches = [
    { x: -width, y: 3, z: 0 },
    { x: width, y: 3, z: 0 },
    { x: 0, y: 3, z: -width },
    { x: 0, y: 3, z: width }
  ];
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
  // A wide lower skirt and rounded upper crown; olive uses a smaller, airy canopy.
  addLayer(3, width, (x, z) => Math.abs(x) + Math.abs(z) <= width + 1 && (!sparse || (Math.abs(x) + Math.abs(z)) % 2 === 0));
  addLayer(4, width, (x, z) => Math.abs(x) + Math.abs(z) <= width + 1 && (!sparse || (x === 0 || z === 0)));
  addLayer(5, upper, (x, z) => Math.abs(x) + Math.abs(z) <= upper + 1 && (!sparse || x === 0 || z === 0));
  if (tall) addLayer(6, 1, (x, z) => Math.abs(x) + Math.abs(z) <= 1);
  return { trunk, branches, leaves };
}

/**
 * Produces a connected branch-block layout for all fruit tree species.
 * Every horizontal arm is filled from the central trunk to its endpoint so
 * support checks never depend on leaves bridging a gap between branch blocks.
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
  const branches = branchPositions.map(position => {
    const key = position.x + "," + position.y + "," + position.z;
    if (seen.has(key)) throw new Error("Duplicate fruit tree branch position: " + key);
    seen.add(key);
    return Object.freeze({
      ...position,
      type: "tfc:fruit_tree_branch",
      treeId,
      branchStage: 0,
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
