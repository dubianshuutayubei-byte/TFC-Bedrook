import { CROP_PROFILES } from "./crop-profiles.mjs";
import { getWildCropSeasonState } from "./wild-crop-season-state.mjs";

// Counts transcribed from the official TFC 1.21.x wild-crop block loot tables.
// Pumpkin and melon wild plants drop seeds only; their fruit blocks are separate.
const WILD_CROP_DROP_PROFILES = Object.freeze({
  alfalfa: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  barley: Object.freeze({ seedMin: 2, seedMax: 3, productMin: 1, productMax: 3 }),
  beet: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  cabbage: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  canola: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  carrot: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  cassava: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  garlic: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  green_beans: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  jute: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  lentils: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  maize: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  melon: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 0, productMax: 0 }),
  oat: Object.freeze({ seedMin: 2, seedMax: 3, productMin: 1, productMax: 3 }),
  onion: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  papyrus: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  peanuts: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  potato: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  pumpkin: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 0, productMax: 0 }),
  radish: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  red_bell_pepper: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3, productItem: "tfc:red_bell_pepper" }),
  rice: Object.freeze({ seedMin: 2, seedMax: 3, productMin: 1, productMax: 3 }),
  rye: Object.freeze({ seedMin: 2, seedMax: 3, productMin: 1, productMax: 3 }),
  soybean: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  squash: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  sugarcane: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  tomato: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3 }),
  wheat: Object.freeze({ seedMin: 2, seedMax: 3, productMin: 1, productMax: 3 }),
  yellow_bell_pepper: Object.freeze({ seedMin: 1, seedMax: 1, productMin: 1, productMax: 3, productItem: "tfc:yellow_bell_pepper" }),
});

function rollInclusive(min, max, random) {
  if (min === max) return min;
  const value = Number(random());
  const normalized = Number.isFinite(value) ? Math.min(0.999999999999, Math.max(0, value)) : 0;
  return min + Math.floor(normalized * (max - min + 1));
}

/**
 * Resolve official TFC wild-crop loot counts without touching Bedrock world state.
 * Wild crops are harvestable only during TFC month indices 5 through 9.
 * Pass a random function in tests to make loot counts deterministic.
 */

/**
 * Resolve the official block-break loot separately from the optional interact harvest.
 * TFC always drops seeds when a wild-crop block is broken; produce is conditional
 * on the block's mature state. Tall crops call this only for their bottom half.
 */
export function resolveWildCropBreakDrops(cropType, isMature, random = Math.random) {
  if (typeof cropType !== "string" || typeof isMature !== "boolean" || typeof random !== "function") {
    return Object.freeze({ valid: false, mature: false, seed: null, amount: 0, product: null, productAmount: 0, reason: "invalid_input" });
  }
  const profile = CROP_PROFILES[cropType];
  const drops = WILD_CROP_DROP_PROFILES[cropType];
  if (!profile?.seed || !drops) {
    return Object.freeze({ valid: false, mature: false, seed: null, amount: 0, product: null, productAmount: 0, reason: "unknown_crop" });
  }
  const product = isMature && drops.productMax > 0 ? drops.productItem ?? profile.harvest ?? null : null;
  return Object.freeze({
    valid: true,
    mature: isMature,
    seed: profile.seed,
    amount: rollInclusive(drops.seedMin, drops.seedMax, random),
    product,
    productAmount: product ? rollInclusive(drops.productMin, drops.productMax, random) : 0,
    reason: isMature ? "ready" : "immature",
  });
}

export function resolveWildCropHarvest(cropType, monthIndex, random = Math.random, isNorthernHemisphere = true) {
  if (typeof cropType !== "string" || !Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11 || typeof random !== "function" || typeof isNorthernHemisphere !== "boolean") {
    return Object.freeze({ valid: false, mature: false, seed: null, amount: 0, product: null, productAmount: 0, reason: "invalid_input" });
  }
  const profile = CROP_PROFILES[cropType];
  const drops = WILD_CROP_DROP_PROFILES[cropType];
  if (!profile?.seed || !drops) {
    return Object.freeze({ valid: false, mature: false, seed: null, amount: 0, product: null, productAmount: 0, reason: "unknown_crop" });
  }
  if (!getWildCropSeasonState(monthIndex, isNorthernHemisphere).mature) {
    return Object.freeze({ valid: true, mature: false, seed: profile.seed, amount: 0, product: profile.harvest ?? null, productAmount: 0, reason: "out_of_harvest_season" });
  }
  // Most crops use the canonical cultivated item; peppers need their own wild-crop color output.
  const product = drops.productMax > 0 ? drops.productItem ?? profile.harvest ?? null : null;
  return Object.freeze({
    valid: true,
    mature: true,
    seed: profile.seed,
    amount: rollInclusive(drops.seedMin, drops.seedMax, random),
    product,
    productAmount: product ? rollInclusive(drops.productMin, drops.productMax, random) : 0,
    reason: "ready",
  });
}
