/** Species that naturally benefit from same-species group cohesion. Predators and aquatic fauna are intentionally excluded. */
export const FAUNA_SOCIAL_SPECIES = Object.freeze([
 "alpaca","bison","boar","bongo","caribou","deer","gazelle","goat","grouse",
 "musk_ox","moose","peafowl","pheasant","quail","sheep","turkey","wildebeest",
 "yak","cow","chicken","duck","penguin","pig","horse","donkey","mule","bactrian_camel","dromedary_camel","rabbit"
]);
const socialSpeciesSet = new Set(FAUNA_SOCIAL_SPECIES);

export function isFaunaSocialSpecies(species) {
 return socialSpeciesSet.has(String(species));
}
export const FAUNA_FLOCK_SPECIES = Object.freeze(["chicken","duck","grouse","peafowl","pheasant","quail","turkey","penguin"]);
const flockSpeciesSet = new Set(FAUNA_FLOCK_SPECIES);

export function getFaunaSocialRange(species) {
 return flockSpeciesSet.has(String(species))
  ? Object.freeze({ minimumDistance: 2, maximumDistance: 8, impulseScale: 0.018 })
  : Object.freeze({ minimumDistance: 4, maximumDistance: 12, impulseScale: 0.025 });
}

export function getFaunaCohesionVector(origin, neighbors, {
 species,
 minimumDistance = 4,
 maximumDistance = 12,
 maximumVerticalDistance = 4,
} = {}) {
 if (!origin || !species || !socialSpeciesSet.has(species) || !Array.isArray(neighbors)) return null;
 let x = 0, z = 0, count = 0;
 for (const candidate of neighbors) {
  if (!candidate || candidate.species !== species || !candidate.location) continue;
  const dx = Number(candidate.location.x) - Number(origin.x);
  const dz = Number(candidate.location.z) - Number(origin.z);
  const dy = Number(candidate.location.y) - Number(origin.y);
  if (Number.isFinite(dy) && Math.abs(dy) > maximumVerticalDistance) continue;
  const distance = Math.hypot(dx, dz);
  if (!Number.isFinite(distance) || distance < 0.01 || distance > maximumDistance) continue;
  x += Number(candidate.location.x);
  z += Number(candidate.location.z);
  count++;
 }
 if (count === 0) return null;
 const centerX = x / count, centerZ = z / count;
 const dx = centerX - Number(origin.x), dz = centerZ - Number(origin.z);
 const distance = Math.hypot(dx, dz);
 if (!Number.isFinite(distance) || distance <= minimumDistance) return null;
 const strength = Math.min(1, (distance - minimumDistance) / Math.max(1, maximumDistance - minimumDistance));
 return Object.freeze({ x: (dx / distance) * strength, z: (dz / distance) * strength, groupSize: count + 1 });
}
