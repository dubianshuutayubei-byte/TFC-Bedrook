/** Lightweight species-level predator/prey relationships for TFC fauna. */
export const FAUNA_ECOLOGY = Object.freeze({
  leopard_seal: { prey: ["cod", "pufferfish", "tropical_fish", "salmon", "rainbow_trout", "lake_trout", "bluegill", "largemouth_bass", "smallmouth_bass", "crappie", "arctic_char", "burbot", "peacock_bass", "pacu", "red_piranha", "northern_pike", "muksun", "tilapia", "spotted_gudgeon"] },
  cougar: { prey: ["deer", "rabbit", "boar", "sheep", "goat"] },
  black_bear: { prey: ["salmon", "cod", "rabbit", "deer"] },
  grizzly_bear: { prey: ["salmon", "cod", "rabbit", "deer", "boar"] },
  direwolf: { prey: ["deer", "caribou", "boar", "sheep", "goat", "rabbit"] },
  wolf: { prey: ["deer", "caribou", "boar", "sheep", "goat", "rabbit"] },
  fox: { prey: ["rabbit", "chicken", "duck", "quail", "grouse", "pheasant"] },
  polar_bear: { prey: ["salmon", "cod", "lake_trout"] },
  hyena: { prey: ["gazelle", "wildebeest", "deer", "boar"] },
  lion: { prey: ["gazelle", "wildebeest", "boar", "deer"] },
  panther: { prey: ["deer", "boar", "rabbit", "peafowl"] },
  tiger: { prey: ["deer", "boar", "moose", "caribou", "gazelle"] },
  sabertooth: { prey: ["deer", "caribou", "moose", "boar"] },
  crocodile: { prey: ["cod", "salmon", "tropical_fish", "turtle", "bluegill", "crappie", "lake_trout", "largemouth_bass", "rainbow_trout", "smallmouth_bass", "northern_pike", "burbot", "arctic_char", "muksun", "tilapia", "spotted_gudgeon", "peacock_bass", "pacu", "red_piranha"] },
  ocelot: { prey: ["rabbit", "chicken", "quail", "pheasant"] },
  orca: { prey: ["cod", "salmon", "tropical_fish", "squid", "dolphin"] }
});

export function getFaunaPrey(species) {
  return [...(FAUNA_ECOLOGY[String(species)]?.prey ?? [])];
}

export function isFaunaPredatorOf(predatorSpecies, preySpecies) {
  return getFaunaPrey(predatorSpecies).includes(String(preySpecies));
}

export function isFaunaThreatenedBy(preySpecies, predatorSpecies) {
  return getFaunaPrey(predatorSpecies).includes(String(preySpecies));
}

export function getFaunaPredators(species) {
  const target = String(species);
  return Object.entries(FAUNA_ECOLOGY)
    .filter(([, profile]) => profile.prey.includes(target))
    .map(([predator]) => predator);
}

/** Normalize Bedrock entity identifiers to the species keys used by FAUNA_ECOLOGY. */
export function normalizeFaunaSpeciesId(typeId, speciesId = null) {
  if (speciesId) return String(speciesId);
  const id = String(typeId ?? "").replace(/^(?:tfc|minecraft):/, "");
  return id === "tropicalfish" ? "tropical_fish" : id;
}


/**
 * Build an escape impulse that points away from a nearby predator.
 * If the predator is directly above/below, use vertical separation instead
 * of producing a zero horizontal vector that can push prey toward the threat.
 */
export function getFaunaEscapeImpulse(origin, threat, horizontalStrength = 0.55, verticalStrength = 0.12) {
  if (!origin || !threat || !origin.location || !threat.location) return null;
  const dx = Number(origin.location.x) - Number(threat.location.x);
  const dz = Number(origin.location.z) - Number(threat.location.z);
  const length = Math.hypot(dx, dz);
  const force = Math.max(0, Number(horizontalStrength) || 0);
  const vertical = Math.abs(Number(verticalStrength) || 0);
  let signedVertical = vertical;
  const originY = Number(origin.location.y);
  const threatY = Number(threat.location.y);
  if (Number.isFinite(originY) && Number.isFinite(threatY) && Math.abs(threatY - originY) > 0.25) {
    signedVertical = threatY > originY ? -vertical : vertical;
  }
  return Object.freeze({
    horizontalForce: Object.freeze(length > 0.0001
      ? { x: (dx / length) * force, z: (dz / length) * force }
      : { x: 0, z: 0 }),
    verticalStrength: signedVertical
  });
}

/** Select the nearest valid candidate in 3D space within the supplied radius. */
export function getNearestFaunaCandidate(origin, candidates, maximumDistance) {
  if (!origin?.location || !Array.isArray(candidates)) return null;
  const radius = Number(maximumDistance);
  if (!Number.isFinite(radius) || radius < 0) return null;
  const limitSquared = radius * radius;
  let nearest = null;
  let nearestDistanceSquared = limitSquared;
  for (const candidate of candidates) {
    if (!candidate?.location) continue;
    const dx = Number(candidate.location.x) - Number(origin.location.x);
    const dy = Number(candidate.location.y) - Number(origin.location.y);
    const dz = Number(candidate.location.z) - Number(origin.location.z);
    if (![dx, dy, dz].every(Number.isFinite)) continue;
    const distanceSquared = dx * dx + dy * dy + dz * dz;
    if (distanceSquared <= nearestDistanceSquared) {
      nearest = candidate;
      nearestDistanceSquared = distanceSquared;
    }
  }
  return nearest;
}
