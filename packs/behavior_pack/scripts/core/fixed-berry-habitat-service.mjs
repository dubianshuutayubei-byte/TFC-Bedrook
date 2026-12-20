import { getTfcForestDensity } from "./tfc-forest-type-service.mjs";

const finiteOrNull = value => typeof value === "number" && Number.isFinite(value) ? value : null;

/**
 * Evaluate the official TFC fixed-berry regional placement constraints.
 * Missing environmental inputs remain unknown; this service never substitutes
 * biome rainfall, current soil hydration, or guessed forest density.
 */
export function evaluateFixedBerryWorldgenHabitat(profileInput, environmentInput = {}) {
  const profile = profileInput && typeof profileInput === "object" ? profileInput : {};
  const environment = environmentInput && typeof environmentInput === "object" ? environmentInput : {};
  const temperatureC = finiteOrNull(environment.temperatureC);
  const groundwater = finiteOrNull(environment.averageGroundwater);
  const forestDensity = finiteOrNull(environment.forestDensity);
  const reasons = [];
  const unknown = [];

  if (temperatureC === null) unknown.push("temperatureC");
  else if (temperatureC < profile.minTemperatureC || temperatureC > profile.maxTemperatureC) reasons.push("temperature");

  if (groundwater === null) unknown.push("averageGroundwater");
  else if (groundwater < profile.minGroundwater || groundwater > profile.maxGroundwater) reasons.push("groundwater");

  if (forestDensity === null) unknown.push("forestDensity");
  else if (forestDensity < profile.minForest || forestDensity > profile.maxForest) reasons.push("forestDensity");

  if (reasons.length) return { status: "unsuitable", reasons, unknown };
  if (unknown.length) return { status: "unknown", reasons: [], unknown };
  return { status: "suitable", reasons: [], unknown: [] };
}


/**
 * Evaluate fixed-berry habitat using an explicit official TFC ForestType ID.
 * Caller-supplied forestDensity is ignored to prevent mismatched type/score data.
 */
export function evaluateFixedBerryWorldgenHabitatFromForestType(profileInput, environmentInput = {}) {
  const environment = environmentInput && typeof environmentInput === "object" ? environmentInput : {};
  const forestDensity = getTfcForestDensity(environment.forestType);
  return evaluateFixedBerryWorldgenHabitat(profileInput, {
    ...environment,
    forestDensity: forestDensity === null ? undefined : forestDensity
  });
}
