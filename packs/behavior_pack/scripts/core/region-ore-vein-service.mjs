import { getOreVeinProfiles, getEligibleOreVeinProfiles, chooseOreVeinReplacement } from "./ore-vein-profiles.mjs";
import { createOreVeinShape, enumerateOreVeinCandidates } from "./ore-vein-geometry.mjs";

function finite(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value)) throw new TypeError(`${name} must be finite`);
  return value;
}
function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}
function rockAtDepth(geology, depth) {
  if (!geology || !Array.isArray(geology.layers)) return null;
  const layer = geology.layers.find(entry => depth >= entry.minDepth && depth <= entry.maxDepth);
  return layer?.rock ?? null;
}

/**
 * Builds a bounded, host-aware ore candidate plan against a generated regional
 * rock column. Java sourceY is deliberately explicit: callers must perform
 * coordinate conversion rather than treating Bedrock Y as Java Y.
 *
 * Feature rarity is preserved as metadata and is NOT treated as a per-block
 * probability. This is a planning/data integration layer, not chunk placement.
 */
export function createRegionalOreVeinPlan(regionEnvironment, {
  sourceY,
  surfaceY,
  origin,
  placementGroup = "veins",
  bounds,
  seed = 0,
  veinIds = null,
} = {}) {
  const y = finite(sourceY, "sourceY");
  const surface = finite(surfaceY, "surfaceY");
  if (!origin || ![origin.x, origin.y, origin.z].every(Number.isInteger)) throw new TypeError("integer vein origin x, y and z are required");
  if (!regionEnvironment?.geology?.layers) throw new TypeError("regionEnvironment.geology is required");
  if (!bounds || !["minX", "maxX", "minY", "maxY", "minZ", "maxZ"].every(key => Number.isInteger(bounds[key]))) {
    throw new TypeError("integer candidate bounds are required");
  }
  if (bounds.minX > bounds.maxX || bounds.minY > bounds.maxY || bounds.minZ > bounds.maxZ) {
    throw new RangeError("candidate bounds minimum must not exceed maximum");
  }
  const volume = (bounds.maxX - bounds.minX + 1) * (bounds.maxY - bounds.minY + 1) * (bounds.maxZ - bounds.minZ + 1);
  if (volume > 4096) throw new RangeError("candidate bounds volume must be between 1 and 4096 blocks");
  if (!Number.isFinite(seed)) throw new TypeError("seed must be finite");
  if (veinIds !== null && !Array.isArray(veinIds)) throw new TypeError("veinIds must be an array or null");
  const allowedIds = veinIds === null ? null : new Set(veinIds.map(String));
  const layers = regionEnvironment.geology.layers;
  const eligible = getOreVeinProfiles().filter(profile => {
    if (allowedIds && !allowedIds.has(profile.id)) return false;
    if (!profile.placementGroups.includes(String(placementGroup))) return false;
    if (y < profile.minY || y > profile.maxY) return false;
    return profile.hostRocks.some(rock => layers.some(layer => layer.rock === rock));
  });
  const plans = [];
  for (const profile of eligible) {
    const random = makeRandom((Math.imul(origin.x, 374761393) ^ Math.imul(origin.y, 2246822519) ^ Math.imul(origin.z, 668265263) ^ Math.imul(Math.trunc(seed), 1442695041) ^ profile.id.split("").reduce((sum, char) => Math.imul(sum ^ char.charCodeAt(0), 16777619), 2166136261)) >>> 0);
    const shape = createOreVeinShape(profile, random);
    const candidates = enumerateOreVeinCandidates(profile, shape, bounds);
    const replacements = [];
    for (const candidate of candidates) {
      // Geometry returns a per-block placement chance, not a binary mask.
      // Apply the chance roll before host replacement, preserving density and
      // edge/taper probabilities instead of filling every candidate voxel.
      if (random() >= candidate.chance) continue;
      const worldY = origin.y + candidate.y;
      const localDepth = surface - worldY;
      if (localDepth < 0) continue;
      const hostRock = rockAtDepth(regionEnvironment.geology, localDepth);
      if (!hostRock || !profile.hostRocks.includes(hostRock)) continue;
      const hostBlock = `tfc:rock/raw/${hostRock}`;
      const outputBlock = chooseOreVeinReplacement(profile.id, hostBlock, random);
      if (outputBlock) replacements.push({ x: origin.x + candidate.x, y: worldY, z: origin.z + candidate.z, local: { ...candidate }, hostRock, hostBlock, outputBlock, placementChance: candidate.chance });
    }
    if (replacements.length) plans.push({
      veinId: profile.id,
      type: profile.type,
      sourceY: y,
      rarity: profile.rarity,
      rarityMeaning: "source_feature_placement_parameter_not_probability",
      replacements,
    });
  }
  return { sourceVersion: "1.21.x", placementGroup, bounds: { ...bounds }, plans };
}
