import { getOreVeinProfiles, getOreVeinSourceVersion } from "./ore-vein-profiles.mjs";

/**
 * Describes what Bedrock's built-in ore_feature can represent without claiming
 * Java/TFC geometry parity. The native ore feature is a blob-style placer;
 * TFC discs/clusters can only be approximated, while elongated pipes/dikes
 * need a different supported world-generation strategy.
 */
export function classifyOreVeinFeatureCompatibility(profileOrId) {
  const profile = typeof profileOrId === "string"
    ? getOreVeinProfiles().find(entry => entry.id === profileOrId)
    : profileOrId;
  if (!profile) throw new RangeError("unknown ore vein profile");
  if (profile.type === "pipe") {
    return Object.freeze({ veinId: profile.id, sourceType: profile.type, nativeFeature: null,
      status: "unsupported_exact_shape", exactParity: false,
      limitations: Object.freeze(["Bedrock minecraft:ore_feature cannot reproduce TFC pipe/dike geometry", "Requires a separately validated native generation design"]) });
  }
  const groups = profile.replacementGroups ?? [];
  if (groups.length === 0) {
    return Object.freeze({ veinId: profile.id, sourceType: profile.type, nativeFeature: null,
      status: "requires_indicator_or_special_generation", exactParity: false,
      limitations: Object.freeze(["No replacement groups are present in the source profile", "This deposit depends on its indicator/special placement semantics"]) });
  }
  const hasNonUnitWeights = groups.some(group => (group.with ?? []).length !== 1 || (group.with ?? []).some(output => Number(output.weight ?? 1) !== 1));
  if (hasNonUnitWeights) {
    return Object.freeze({ veinId: profile.id, sourceType: profile.type, nativeFeature: null,
      status: "requires_weighted_replacement_strategy", exactParity: false,
      limitations: Object.freeze(["TFC weighted replacement outputs cannot be represented faithfully by ordered ore_feature rules", "A weighted selection strategy must be implemented before generating this feature"]) });
  }
  if (profile.type === "disc" || profile.type === "cluster" || profile.type === "kaolin_disc") {
    return Object.freeze({ veinId: profile.id, sourceType: profile.type, nativeFeature: "minecraft:ore_feature",
      status: "approximation_only", exactParity: false,
      limitations: Object.freeze(["Native ore_feature blob geometry is not the TFC source shape", "Java placement rarity and source Y need explicit Bedrock conversion", "Feature placement rules and biome placement remain unconnected"]) });
  }
  return Object.freeze({
    veinId: profile.id,
    sourceType: profile.type,
    nativeFeature: null,
    status: "unsupported_shape_type",
    exactParity: false,
    limitations: Object.freeze(["No validated Bedrock native feature mapping exists"]),
  });
}

export function buildOreVeinFeatureCompatibilityReport() {
  const profiles = getOreVeinProfiles();
  const entries = profiles.map(classifyOreVeinFeatureCompatibility);
  const counts = entries.reduce((result, entry) => {
    result[entry.status] = (result[entry.status] ?? 0) + 1;
    return result;
  }, {});
  return Object.freeze({
    sourceVersion: getOreVeinSourceVersion(),
    total: entries.length,
    exactParityCount: entries.filter(entry => entry.exactParity).length,
    counts: Object.freeze(counts),
    entries: Object.freeze(entries),
    generationConnected: false,
  });
}
