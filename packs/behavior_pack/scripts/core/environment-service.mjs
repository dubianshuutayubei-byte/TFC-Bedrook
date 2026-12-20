const DIMENSION_ALIASES = Object.freeze({
  "minecraft:overworld": "overworld",
  "minecraft:nether": "nether",
  "minecraft:the_end": "the_end"
});

export function normalizeDimensionId(value) {
  const id = String(value ?? "").trim().toLowerCase();
  return DIMENSION_ALIASES[id] ?? id.replace(/^minecraft:/, "");
}

export function normalizeWeather(value) {
  const weather = String(value ?? "clear").trim().toLowerCase();
  if (weather.includes("thunder")) return "thunder";
  if (weather.includes("rain")) return "rain";
  return "clear";
}

export function getRainfallMm(weather, rainfallPerTick = 0.8, regionalMultiplier = 1) {
  const amount = Number(rainfallPerTick);
  if (!Number.isFinite(amount) || amount < 0) throw new RangeError("rainfallPerTick must be a non-negative finite number");
  const multiplier = Number(regionalMultiplier);
  if (!Number.isFinite(multiplier) || multiplier < 0) throw new RangeError("regionalMultiplier must be a non-negative finite number");
  const normalized = normalizeWeather(weather);
  return normalized === "rain" || normalized === "thunder" ? amount * multiplier : 0;
}

/** Approximate rainfall factor inferred from vanilla biome families. */
export function inferBiomeRainfallMultiplierFromBiomeId(biomeId) {
  const raw = String(biomeId ?? "").toLowerCase();
  const customTargets = {
    "tfc:collisional_mountains": "stony_peaks",
    "tfc:old_mountains": "windswept_forest",
    "tfc:rolling_hills": "forest",
    "tfc:highlands": "meadow",
    "tfc:plateau": "savanna_plateau",
    "tfc:mountains": "stony_peaks",
    "tfc:glaciated_mountains": "frozen_peaks",
    "tfc:river": "river"
  };
  const id = customTargets[raw] ?? raw.replace(/^minecraft:/, "");
  if (/(desert|badlands)/.test(id)) return 0.15;
  if (/savanna/.test(id)) return 0.55;
  if (/(jungle|mangrove|swamp)/.test(id)) return 1.45;
  if (/(taiga|snowy|frozen|grove)/.test(id)) return 0.8;
  if (/(forest|birch|cherry_grove)/.test(id)) return 1.1;
  if (/(ocean|river|beach)/.test(id)) return 1.05;
  return 1;
}


/**
 * Approximate annual rainfall used by fruit-climate and composting fallbacks.
 * Custom TFC biomes follow the representative vanilla climate family used by
 * climate-service; these are broad Bedrock-side estimates, not TFC groundwater.
 */
export function getBiomeAverageRainfallMm(biomeId) {
  const raw = String(biomeId ?? "").toLowerCase();
  const customTargets = Object.freeze({
    "tfc:collisional_mountains": "stony_peaks",
    "tfc:old_mountains": "windswept_forest",
    "tfc:rolling_hills": "forest",
    "tfc:highlands": "meadow",
    "tfc:plateau": "savanna_plateau",
    "tfc:mountains": "stony_peaks",
    "tfc:glaciated_mountains": "frozen_peaks",
    "tfc:river": "river"
  });
  const id = customTargets[raw] ?? raw.replace(/^minecraft:/, "");
  if (/(desert|badlands)/.test(id)) return 75;
  if (/(jungle|mangrove_swamp)/.test(id)) return 450;
  if (/swamp/.test(id)) return 400;
  if (/savanna/.test(id)) return 175;
  if (/forest|birch|cherry_grove/.test(id)) return 300;
  if (/ocean|river|beach/.test(id)) return 275;
  if (/taiga|snowy|frozen|grove/.test(id)) return 225;
  return 250;
}
