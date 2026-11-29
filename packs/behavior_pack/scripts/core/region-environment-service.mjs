import { sampleTerrainProfile } from "./terrain-profile-service.mjs";
import { chooseTfcRockRegionType, createTfcRockColumnProfile } from "./rock-strata-profiles.mjs";
import {
  sampleTfcRegionalClimate,
  adjustTfcAverageTemperatureForElevation,
  modifyTfcBaseGroundwaterForSurface,
  calculateTfcAverageGroundwater,
} from "./climate-service.mjs";

function createCoordinateRandom(x, z, seed = 0) {\n  let state = (Math.imul(Math.trunc(x), 374761393) ^ Math.imul(Math.trunc(z), 668265263) ^ Math.imul(Math.trunc(seed), 1442695041)) >>> 0;\n  return () => {\n    state = (state + 0x6D2B79F5) >>> 0;\n    let value = state;\n    value = Math.imul(value ^ (value >>> 15), value | 1);\n    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);\n    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;\n  };\n}\n\nfunction finite(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`);
  }
  return value;
}

/**
 * Combines terrain and TFC climate prototypes. Geographic context and starting
 * groundwater are explicit inputs; this never guesses coast distance, land/sea
 * status, or groundwater from a vanilla biome name.
 *
 * Data-layer integration only: not a Bedrock chunk-generation hook and not
 * Java OpenSimplex2S parity.
 */
export function sampleTfcRegionEnvironment(x, z, options = {}) {
  finite(x, "x");
  finite(z, "z");
  const terrainProfile = options.terrainProfile ?? {};
  const climateProfile = options.climateProfile ?? {};
  const geographic = options.geographicContext;
  if (!geographic || typeof geographic !== "object") {
    throw new TypeError("geographicContext is required");
  }
  for (const key of ["isLand", "distanceToEdge", "distanceToOcean", "distanceToWestCoast"]) {
    if (geographic[key] === undefined || geographic[key] === null) {
      throw new TypeError(`geographicContext.${key} is required`);
    }
  }
  if (typeof geographic.isLand !== "boolean") {
    throw new TypeError("geographicContext.isLand must be boolean");
  }
  const terrain = sampleTerrainProfile(x, z, terrainProfile);\n  const geologyContext = options.geologyContext ?? {};\n  const rockRegionType = chooseTfcRockRegionType(\n    { land: geographic.isLand },\n    Array.isArray(geologyContext.neighborhood) ? geologyContext.neighborhood : [],\n  );\n  const geology = createTfcRockColumnProfile(rockRegionType, {\n    layerCount: geologyContext.layerCount ?? 6,\n    layerThickness: geologyContext.layerThickness ?? 48,\n    thicknessVariance: geologyContext.thicknessVariance ?? 0,\n    random: createCoordinateRandom(x, z, terrainProfile.seed ?? 0),\n  });
  const regionalClimate = sampleTfcRegionalClimate({
    ...climateProfile, x, z,
    isLand: geographic.isLand,
    distanceToEdge: finite(geographic.distanceToEdge, "distanceToEdge"),
    distanceToOcean: finite(geographic.distanceToOcean, "distanceToOcean"),
    distanceToWestCoast: finite(geographic.distanceToWestCoast, "distanceToWestCoast"),
  });
  const seaLevel = finite(terrainProfile.seaLevel ?? 63, "seaLevel");
  const averageTemperatureC = adjustTfcAverageTemperatureForElevation(
    terrain.elevation, regionalClimate.temperatureC, seaLevel,
  );
  let averageGroundwater = null;
  if (options.startingGroundwater !== undefined && options.startingGroundwater !== null) {
    const baseGroundwater = modifyTfcBaseGroundwaterForSurface(
      terrain.elevation, finite(options.startingGroundwater, "startingGroundwater"), seaLevel,
    );
    averageGroundwater = calculateTfcAverageGroundwater(baseGroundwater, regionalClimate.averageRainfall);
  }
  return {
    terrain,
    climate: { ...regionalClimate, averageTemperatureC, averageGroundwater },
    provenance: {
      terrainModel: "deterministic_smooth_value_noise_prototype",\n      geologyModel: "official_tfc_1_21_x_rock_graph_with_bedrock_column_thickness",
      climateNoiseModel: regionalClimate.noiseModel,
      groundwater: averageGroundwater === null ? "unknown_starting_groundwater" : "source_formula_from_explicit_starting_groundwater",
      worldGenerationConnected: false,
    },
  };
}
