import { getWildCropsForClimate } from "./wild-crop-habitat-service.mjs";

const DEFAULTS = Object.freeze({ candidatesPerChunk: 3, patchRadius: 2 });

function finiteInteger(value, name) {
  if (!Number.isSafeInteger(value)) throw new TypeError(name + " must be a safe integer");
  return value;
}

function hash32(value) {
  let hash = value >>> 0;
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x7feb352d);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x846ca68b);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

function normalizeWorldSeed(value) {
  if (Number.isSafeInteger(value)) return value;
  if (typeof value !== "string" || value.length === 0) throw new TypeError("worldSeed must be a safe integer or non-empty string");
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function sample(seed, chunkX, chunkZ, index, salt) {
  let value = hash32(seed);
  value = hash32(value ^ hash32(chunkX));
  value = hash32(value ^ hash32(chunkZ));
  value = hash32(value ^ hash32(index));
  return hash32(value ^ hash32(salt)) / 0x100000000;
}

/**
 * Expand one patch into local chunk coordinates.
 *
 * Positions are circular, unique, and clipped to the owning 16x16 chunk so a
 * runtime adapter never needs to read or write a neighboring chunk.
 */
export function getWildCropPatchPositions(centerX, centerZ, radius) {
  finiteInteger(centerX, "centerX");
  finiteInteger(centerZ, "centerZ");
  finiteInteger(radius, "radius");
  if (centerX < 0 || centerX > 15 || centerZ < 0 || centerZ > 15) {
    throw new RangeError("patch center must be inside the chunk");
  }
  if (radius < 0 || radius > 8) throw new RangeError("radius must be between 0 and 8");

  const positions = [];
  for (let dz = -radius; dz <= radius; dz += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      if (dx * dx + dz * dz > radius * radius) continue;
      const x = centerX + dx;
      const z = centerZ + dz;
      if (x < 0 || x > 15 || z < 0 || z > 15) continue;
      positions.push(Object.freeze({ x, z }));
    }
  }
  return Object.freeze(positions);
}

/** Plan deterministic patch geometry independently of a chunk-wide climate. */
export function getRankedPatchCenters(chunkX, chunkZ, worldSeed, candidatesPerChunk, patchRadius) {
  const minimumCenterSpacing = Math.max(1, patchRadius * 2 + 1);
  const centers = [];
  for (let index = 0; index < candidatesPerChunk; index += 1) {
    // The former implementation sorted all 256 cells, then selected the
    // first valid one. A single stable minimum scan is equivalent: ties keep
    // the earlier cell index, matching JavaScript's stable sort behavior.
    // This removes repeated O(256 log 256) sorting for every candidate/chunk.
    let center = null;
    for (let cell = 0; cell < 256; cell += 1) {
      const x = cell % 16;
      const z = Math.floor(cell / 16);
      if (!centers.every(existing => {
        const dx = x - existing.x;
        const dz = z - existing.z;
        return dx * dx + dz * dz >= minimumCenterSpacing * minimumCenterSpacing;
      })) continue;
      const rank = sample(worldSeed, chunkX * 16 + x, chunkZ * 16 + z, index, 53);
      if (!center || rank < center.rank) {
        center = { x, z, rank, candidateIndex: index };
      }
    }
    if (center) centers.push(center);
  }
  return centers;
}

/** Plan deterministic patch geometry independently of a chunk-wide climate. */
export function planWildCropPatchLocations({ chunkX, chunkZ, worldSeed = 0, candidatesPerChunk = DEFAULTS.candidatesPerChunk, patchRadius = DEFAULTS.patchRadius } = {}) {
  finiteInteger(chunkX, "chunkX");
  finiteInteger(chunkZ, "chunkZ");
  worldSeed = normalizeWorldSeed(worldSeed);
  finiteInteger(candidatesPerChunk, "candidatesPerChunk");
  finiteInteger(patchRadius, "patchRadius");
  if (candidatesPerChunk < 0 || candidatesPerChunk > 16) throw new RangeError("candidatesPerChunk must be between 0 and 16");
  if (patchRadius < 0 || patchRadius > 8) throw new RangeError("patchRadius must be between 0 and 8");

  const minimumCenterSpacing = Math.max(1, patchRadius * 2 + 1);
  const localCenters = getRankedPatchCenters(chunkX, chunkZ, worldSeed, candidatesPerChunk, patchRadius);
  // Neighboring chunks are planned independently, so arbitrate close centers
  // with the same deterministic rank to prevent patch clusters joining at seams.
  const chunkReach = Math.ceil(minimumCenterSpacing / 16);
  const neighboringCenters = [];
  for (let dz = -chunkReach; dz <= chunkReach; dz += 1) {
    for (let dx = -chunkReach; dx <= chunkReach; dx += 1) {
      if (dx === 0 && dz === 0) continue;
      neighboringCenters.push(...getRankedPatchCenters(chunkX + dx, chunkZ + dz, worldSeed, candidatesPerChunk, patchRadius)
        .map(center => ({
          ...center,
          absoluteX: (chunkX + dx) * 16 + center.x,
          absoluteZ: (chunkZ + dz) * 16 + center.z,
          chunkX: chunkX + dx,
          chunkZ: chunkZ + dz,
        })));
    }
  }

  const patches = [];
  for (const center of localCenters) {
    const absoluteX = chunkX * 16 + center.x;
    const absoluteZ = chunkZ * 16 + center.z;
    const blockedByNeighbor = neighboringCenters.some(neighbor => {
      const dx = absoluteX - neighbor.absoluteX;
      const dz = absoluteZ - neighbor.absoluteZ;
      if (dx * dx + dz * dz >= minimumCenterSpacing * minimumCenterSpacing) return false;
      if (neighbor.rank !== center.rank) return neighbor.rank < center.rank;
      return neighbor.absoluteX < absoluteX ||
        (neighbor.absoluteX === absoluteX && neighbor.absoluteZ < absoluteZ) ||
        (neighbor.absoluteX === absoluteX && neighbor.absoluteZ === absoluteZ && neighbor.candidateIndex < center.candidateIndex);
    });
    if (blockedByNeighbor) continue;
    const { x, z, candidateIndex } = center;
    const positions = getWildCropPatchPositions(x, z, patchRadius).slice().sort((left, right) => {
      const l = sample(worldSeed, chunkX * 16 + left.x, chunkZ * 16 + left.z, candidateIndex, 101);
      const r = sample(worldSeed, chunkX * 16 + right.x, chunkZ * 16 + right.z, candidateIndex, 101);
      return l - r;
    });
    patches.push(Object.freeze({ x, z, radius: patchRadius, positions: Object.freeze(positions), candidateIndex }));
  }
  return Object.freeze(patches);
}

/** Select a crop from the climate measured at one absolute candidate location. */
export function selectWildCropForClimate({ worldSeed = 0, blockX, blockZ, candidateIndex = 0, averageTemperatureC, averageRainfallMm } = {}) {
  finiteInteger(blockX, 'blockX'); finiteInteger(blockZ, 'blockZ'); finiteInteger(candidateIndex, 'candidateIndex');
  const suitable = getWildCropsForClimate(averageTemperatureC, averageRainfallMm);
  if (!suitable.length) return null;
  const seed = normalizeWorldSeed(worldSeed);
  return suitable[Math.floor(sample(seed, blockX, blockZ, candidateIndex, 211) * suitable.length)];
}
/**
 * Plan stable wild-crop patch candidates for one chunk.
 *
 * This pure planner intentionally does not place blocks or load chunks. The
 * caller must still verify surface blocks, vegetation clearance, dimension,
 * and the TFC natural-vegetation rules before placement.
 */
export function planWildCropPatches({
  chunkX,
  chunkZ,
  averageTemperatureC,
  averageRainfallMm,
  worldSeed = 0,
  candidatesPerChunk = DEFAULTS.candidatesPerChunk,
  patchRadius = DEFAULTS.patchRadius,
} = {}) {
  finiteInteger(chunkX, "chunkX");
  finiteInteger(chunkZ, "chunkZ");
  worldSeed = normalizeWorldSeed(worldSeed);
  finiteInteger(candidatesPerChunk, "candidatesPerChunk");
  finiteInteger(patchRadius, "patchRadius");
  if (candidatesPerChunk < 0 || candidatesPerChunk > 16) {
    throw new RangeError("candidatesPerChunk must be between 0 and 16");
  }
  if (patchRadius < 0 || patchRadius > 8) {
    throw new RangeError("patchRadius must be between 0 and 8");
  }
  if (!Number.isFinite(averageTemperatureC) || !Number.isFinite(averageRainfallMm)) return [];

  const suitableCrops = getWildCropsForClimate(averageTemperatureC, averageRainfallMm);
  if (!suitableCrops.length || candidatesPerChunk === 0) return [];

  const patches = [];
  for (let index = 0; index < candidatesPerChunk; index += 1) {
    const cropIndex = Math.floor(sample(worldSeed, chunkX, chunkZ, index, 11) * suitableCrops.length);
    const x = Math.floor(sample(worldSeed, chunkX, chunkZ, index, 23) * 16);
    const z = Math.floor(sample(worldSeed, chunkX, chunkZ, index, 37) * 16);
    const positions = getWildCropPatchPositions(x, z, patchRadius)
      .slice()
      .sort((left, right) => {
        const leftOrder = sample(worldSeed, chunkX + left.x, chunkZ + left.z, index, 101);
        const rightOrder = sample(worldSeed, chunkX + right.x, chunkZ + right.z, index, 101);
        return leftOrder - rightOrder;
      });
    patches.push(Object.freeze({
      cropId: suitableCrops[cropIndex],
      x,
      z,
      radius: patchRadius,
      positions: Object.freeze(positions),
      candidateIndex: index,
    }));
  }
  return Object.freeze(patches);
}
