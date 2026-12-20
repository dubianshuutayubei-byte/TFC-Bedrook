const finiteOrNull = value => typeof value === "number" && Number.isFinite(value) ? value : null;

function validRange(profile, minKey, maxKey) {
  const min = profile[minKey];
  const max = profile[maxKey];
  if (min === undefined && max === undefined) return true;
  if (min !== undefined && (typeof min !== "number" || !Number.isFinite(min))) return false;
  if (max !== undefined && (typeof max !== "number" || !Number.isFinite(max))) return false;
  return min === undefined || max === undefined || min <= max;
}

/**
 * Evaluate regional TFC plant placement constraints.
 * Unknown environmental inputs never silently pass. Optional min/max forest
 * bounds are honored only when present in the source profile.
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
    if (!validRange(profile,
      constraint.reason === "temperature" ? "minTemperatureC" : constraint.reason === "groundwater" ? "minGroundwater" : "minForest",
      constraint.reason === "temperature" ? "maxTemperatureC" : constraint.reason === "groundwater" ? "maxGroundwater" : "maxForest")) {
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

  if (reasons.length) return { status: "unsuitable", reasons, unknown };
  if (unknown.length) return { status: "unknown", reasons: [], unknown };
  return { status: "suitable", reasons: [], unknown: [] };
}
