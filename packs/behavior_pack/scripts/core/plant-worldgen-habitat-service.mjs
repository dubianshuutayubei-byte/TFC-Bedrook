import { getTfcForestDensity } from "./tfc-forest-type-service.mjs";

const finiteOrNull = value => typeof value === "number" && Number.isFinite(value) ? value : null;

function validRange(profile, minKey, maxKey) {
  const min = profile[minKey];
  const max = profile[maxKey];
  if (min === undefined && max === undefined) return true;
  if (min !== undefined && (typeof min !== "number" || !Number.isFinite(min))) return false;
  if (max !== undefined && (typeof max !== "number" || !Number.isFinite(max))) return false;
  return min === undefined || max === undefined || min <= max;
}

function evaluateForestTypes(profile, environment) {
  const allowed = profile.forestTypes ?? profile.forest_types;
  if (allowed === undefined || (Array.isArray(allowed) && allowed.length === 0)) {
    return { reason: false, unknown: false };
  }
  if (!Array.isArray(allowed) || allowed.some(type => typeof type !== "string" || !type.length)) {
    return { reason: false, unknown: true };
  }
  const actual = environment.forestType;
  if (typeof actual !== "string" || !actual.length) {
    return { reason: false, unknown: true };
  }
  return { reason: !allowed.includes(actual.toLowerCase()), unknown: false };
}

/**
 * Evaluate regional TFC plant placement constraints.
 * Unknown environmental inputs never silently pass. Optional min/max forest
 * bounds are honored only when present in the source profile. TFC's separate
 * forest_types predicate is evaluated only when the profile declares it.
 */
export function evaluatePlantWorldgenHabitat(profileInput, environmentInput = {}) {
  const profile = profileInput && typeof profileInput === "object" ? profileInput : {};
  const environment = environmentInput && typeof environmentInput === "object" ? environmentInput : {};
  const constraints = [
    { key: "temperatureC", min: profile.minTemperatureC, max: profile.maxTemperatureC, reason: "temperature" },
    { key: "averageGroundwater", min: profile.minGroundwater, max: profile.maxGroundwater, reason: "groundwater" },
    { key: "forestDensity", min: profile.minForest, max: profile.maxForest, reason: "forestDensity" }
  ];
  const reasons = [];
  const unknown = [];

  for (const constraint of constraints) {
    if (constraint.min === undefined && constraint.max === undefined) continue;
    const minKey = constraint.reason === "temperature" ? "minTemperatureC" : constraint.reason === "groundwater" ? "minGroundwater" : "minForest";
    const maxKey = constraint.reason === "temperature" ? "maxTemperatureC" : constraint.reason === "groundwater" ? "maxGroundwater" : "maxForest";
    if (!validRange(profile, minKey, maxKey)) {
      unknown.push(constraint.key + ":invalid_profile");
      continue;
    }
    const actual = finiteOrNull(environment[constraint.key]);
    if (actual === null) {
      unknown.push(constraint.key);
      continue;
    }
    if ((constraint.min !== undefined && actual < constraint.min)
      || (constraint.max !== undefined && actual > constraint.max)) {
      reasons.push(constraint.reason);
    }
  }

  const forestTypes = evaluateForestTypes(profile, environment);
  if (forestTypes.reason) reasons.push("forestType");
  if (forestTypes.unknown) unknown.push("forestType");

  if (reasons.length) return { status: "unsuitable", reasons, unknown };
  if (unknown.length) return { status: "unknown", reasons: [], unknown };
  return { status: "suitable", reasons: [], unknown: [] };
}


/**
 * Evaluate placement from an explicit official TFC ForestType ID.
 * The official density is derived from the ID; caller-supplied forestDensity
 * is intentionally ignored to prevent contradictory type/density pairs.
 */
export function evaluatePlantWorldgenHabitatFromForestType(profileInput, environmentInput = {}) {
  const environment = environmentInput && typeof environmentInput === "object" ? environmentInput : {};
  const forestDensity = getTfcForestDensity(environment.forestType);
  return evaluatePlantWorldgenHabitat(profileInput, {
    ...environment,
    forestDensity: forestDensity === null ? undefined : forestDensity
  });
}
