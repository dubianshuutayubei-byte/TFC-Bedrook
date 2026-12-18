import { isWildCropMatureInMonthIndex } from "./crop-season-cycle-service.mjs";

/**
 * Resolve the Field Guide wild-crop seasonal appearance from the TFC month.
 *
 * Wild crops are mature from June through October (zero-based month indices
 * 5..9). Outside that interval they use the dead appearance. This pure helper
 * does not mutate blocks or read Minecraft APIs.
 */
export function getWildCropSeasonState(monthIndex) {
  if (!Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    return Object.freeze({ valid: false, mature: false, appearance: "unknown" });
  }
  const mature = isWildCropMatureInMonthIndex(monthIndex);
  return Object.freeze({
    valid: true,
    mature,
    appearance: mature ? "mature" : "dead",
  });
}
