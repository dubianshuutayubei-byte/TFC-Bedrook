import { getTfcForestDensity } from "./tfc-forest-type-service.mjs";

const finiteOrNull = value => typeof value === "number" && Number.isFinite(value) ? value : null;

function validProfileRange(profile, minKey, maxKey) {
  const min = profile[minKey];
  const max = profile[maxKey];
  return typeof min === "number" && Number.isFinite(min)
    && typeof max === "number" && Number.isFinite(max)
    && min <= max;
}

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

  const ranges = [
    { min: "minTemperatureC", max: "maxTemperatureC", value: temperatureC, key: "temperatureC", reason: "temperature" },
    { min: "minGroundwater", max: "maxGroundwater", value: groundwater, key: "averageGroundwater", reason: "groundwater" },
    { min: "minForest", max: "maxForest", value: forestDensity, key: "forestDensity", reason: "forestDensity" }
  ];

  for (const range of ranges) {
    if (!validProfileRange(profile, range.min, range.max)) {
      unknown.push(range.key + ":invalid_profile");
      continue;
    }
    if (range.value === null) {
      unknown.push(range.key);
      continue;
    }
    if (range.value < profile[range.min] || range.value > profile[range.max]) {
      reasons.push(range.reason);
    }
  }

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
