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

function sample(seed, chunkX, chunkZ, index, salt) {
  let value = hash32(seed);
  value = hash32(value ^ hash32(chunkX));
  value = hash32(value ^ hash32(chunkZ));
  value = hash32(value ^ hash32(index));
  return hash32(value ^ hash32(salt)) / 0x100000000;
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
  finiteInteger(worldSeed, "worldSeed");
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
    patches.push(Object.freeze({
      cropId: suitableCrops[cropIndex],
      x: Math.floor(sample(worldSeed, chunkX, chunkZ, index, 23) * 16),
      z: Math.floor(sample(worldSeed, chunkX, chunkZ, index, 37) * 16),
      radius: patchRadius,
      candidateIndex: index,
    }));
  }
  return Object.freeze(patches);
}
