// Shared, deterministic canopy layout for the eight TFC fruit-tree species.
// Coordinates are relative to the sapling position; trunk and branch positions are logs.
export function getFruitTreeStructureLayout() {
  const trunk = Array.from({ length: 4 }, (_, y) => ({ x: 0, y, z: 0 }));
  const branches = [
    { x: -2, y: 3, z: 0 },
    { x: 2, y: 3, z: 0 },
    { x: 0, y: 3, z: -2 },
    { x: 0, y: 3, z: 2 }
  ];
  const leaves = [];
  // Broad lower crown with clipped corners, then a smaller rounded crown.
  for (let x = -2; x <= 2; x++) {
    for (let z = -2; z <= 2; z++) {
      if (Math.abs(x) + Math.abs(z) <= 3 && !(Math.abs(x) === 2 && Math.abs(z) === 1) && !(Math.abs(x) === 1 && Math.abs(z) === 2)) {
        if (!(x === 0 && z === 0) && !(Math.abs(x) === 2 && z === 0) && !(Math.abs(z) === 2 && x === 0)) leaves.push({ x, y: 3, z });
      }
      if (Math.abs(x) + Math.abs(z) <= 3) leaves.push({ x, y: 4, z });
    }
  }
  for (let x = -1; x <= 1; x++) {
    for (let z = -1; z <= 1; z++) leaves.push({ x, y: 5, z });
  }
  return { trunk, branches, leaves };
}
