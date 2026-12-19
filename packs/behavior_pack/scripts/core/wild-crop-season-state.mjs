import { isWildCropMatureInMonthIndex } from "./crop-season-cycle-service.mjs";

/**
 * Resolve the Field Guide wild-crop seasonal appearance.
 * Southern-hemisphere locations use the opposite half-year, matching TFC's
 * hemispherical calendar month mapping. monthIndex is zero-based.
 */
export function getWildCropSeasonState(monthIndex, isNorthernHemisphere = true) {
  if (!Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11 || typeof isNorthernHemisphere !== "boolean") {
    return Object.freeze({ valid: false, mature: false, appearance: "unknown", effectiveMonthIndex: null });
  }
  const effectiveMonthIndex = isNorthernHemisphere ? monthIndex : (monthIndex + 6) % 12;
  const mature = isWildCropMatureInMonthIndex(effectiveMonthIndex);
  return Object.freeze({
    valid: true,
    mature,
    appearance: mature ? "mature" : "dead",
    effectiveMonthIndex,
  });
}
