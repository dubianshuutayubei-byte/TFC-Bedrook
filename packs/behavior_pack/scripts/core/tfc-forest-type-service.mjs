const FOREST_TYPES = Object.freeze({
  grassland: { density: 0, subtype: "none", fullForest: false },
  clearing: { density: 0, subtype: "none", fullForest: false },
  shrubland: { density: 0, subtype: "none", fullForest: false },
  sparse: { density: 2, subtype: "none", fullForest: false },
  savanna_monoculture: { density: 1, subtype: "savanna", fullForest: false },
  savanna_diverse: { density: 1, subtype: "savanna", fullForest: false },
  savanna_alternate: { density: 1, subtype: "savanna", fullForest: false },
  savanna_shrub_monoculture: { density: 1, subtype: "savanna", fullForest: false },
  savanna_shrub_diverse: { density: 1, subtype: "savanna", fullForest: false },
  savanna_shrub_alternate: { density: 1, subtype: "savanna", fullForest: false },
  primary_monoculture: { density: 3, subtype: "primary", fullForest: true },
  primary_diverse: { density: 4, subtype: "primary", fullForest: true },
  primary_alternate: { density: 4, subtype: "primary", fullForest: true },
  secondary_monoculture: { density: 3, subtype: "secondary", fullForest: true },
  secondary_monoculture_tall: { density: 3, subtype: "secondary", fullForest: true },
  secondary_diverse: { density: 3, subtype: "secondary", fullForest: true },
  secondary_bamboo: { density: 3, subtype: "secondary", fullForest: true },
  secondary_diverse_tall: { density: 3, subtype: "secondary", fullForest: true },
  secondary_dense: { density: 4, subtype: "secondary", fullForest: true },
  secondary_dense_tall: { density: 4, subtype: "secondary", fullForest: true },
  secondary_alternate: { density: 3, subtype: "secondary", fullForest: true },
  edge_monoculture: { density: 2, subtype: "edge", fullForest: false },
  edge_diverse: { density: 2, subtype: "edge", fullForest: false },
  edge_alternate: { density: 2, subtype: "edge", fullForest: false },
  edge_bamboo: { density: 2, subtype: "edge", fullForest: false },
  dead_monoculture: { density: 2, subtype: "dead", fullForest: false },
  dead_diverse: { density: 2, subtype: "dead", fullForest: false },
  dead_alternate: { density: 3, subtype: "dead", fullForest: false },
  dead_bamboo: { density: 3, subtype: "dead", fullForest: false }
});

export function normalizeTfcForestType(value) {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toLowerCase();
  return Object.hasOwn(FOREST_TYPES, normalized) ? normalized : null;
}

/**
 * Resolves only an explicit official TFC ForestType identifier.
 * It intentionally does not infer forest type from biome IDs or nearby blocks.
 */
export function getTfcForestTypeProfile(value) {
  const id = normalizeTfcForestType(value);
  if (!id) return null;
  return Object.freeze({ id, ...FOREST_TYPES[id] });
}

export function getTfcForestDensity(value) {
  return getTfcForestTypeProfile(value)?.density ?? null;
}

export function isTfcFullForestType(value) {
  return getTfcForestTypeProfile(value)?.fullForest ?? null;
}

export function matchesTfcForestTypeFilter(value, allowedTypes) {
  if (!Array.isArray(allowedTypes) || allowedTypes.length === 0) return true;
  const id = normalizeTfcForestType(value);
  if (!id || allowedTypes.some(type => normalizeTfcForestType(type) === null)) return null;
  return allowedTypes.some(type => normalizeTfcForestType(type) === id);
}
