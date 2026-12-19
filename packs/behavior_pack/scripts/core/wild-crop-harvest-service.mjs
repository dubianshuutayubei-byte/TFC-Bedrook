import { CROP_PROFILES } from "./crop-profiles.mjs";
import { isWildCropMatureInMonthIndex } from "./crop-season-cycle-service.mjs";

/**
 * Resolve the seed output for a wild crop without touching Bedrock world state.
 * Wild crops are harvestable only during TFC month indices 5 through 9.
 */
export function resolveWildCropHarvest(cropType, monthIndex) {
  if (typeof cropType !== "string" || !Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    return Object.freeze({ valid: false, mature: false, seed: null, amount: 0, product: null, productAmount: 0, reason: "invalid_input" });
  }
  const profile = CROP_PROFILES[cropType];
  if (!profile?.seed) {
    return Object.freeze({ valid: false, mature: false, seed: null, amount: 0, product: null, productAmount: 0, reason: "unknown_crop" });
  }
  if (!isWildCropMatureInMonthIndex(monthIndex)) {
    return Object.freeze({ valid: true, mature: false, seed: profile.seed, amount: 0, product: profile.harvest ?? null, productAmount: 0, reason: "out_of_harvest_season" });
  }
  return Object.freeze({ valid: true, mature: true, seed: profile.seed, amount: 1, product: profile.harvest ?? null, productAmount: profile.harvest ? 1 : 0, reason: "ready" });
}
