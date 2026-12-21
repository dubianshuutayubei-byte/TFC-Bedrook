/**
 * Climate suitability for naturally occurring TFC wild-crop patches.
 * Values are transcribed from the TFC 1.21 Field Guide Wild Crops table.
 * These are average annual temperature and rainfall bounds, not planted-crop
 * growth limits. Hydration is intentionally not part of wild-crop selection.
 */
export const WILD_CROP_HABITATS = Object.freeze({
  cassava: Object.freeze({ minTemperatureC: 10.4, maxTemperatureC: 40, minRainfallMm: 260, maxRainfallMm: 500 }),
  green_beans: Object.freeze({ minTemperatureC: -4, maxTemperatureC: 19.4, minRainfallMm: 150, maxRainfallMm: 410 }),
  lentils: Object.freeze({ minTemperatureC: -7.6, maxTemperatureC: 19.4, minRainfallMm: 75, maxRainfallMm: 190 }),
  peanuts: Object.freeze({ minTemperatureC: 12.2, maxTemperatureC: 40, minRainfallMm: 130, maxRainfallMm: 360 }),
  soybean: Object.freeze({ minTemperatureC: -9.4, maxTemperatureC: 15.8, minRainfallMm: 160, maxRainfallMm: 410 }),
  barley: Object.freeze({ minTemperatureC: -9.4, maxTemperatureC: 17.6, minRainfallMm: 70, maxRainfallMm: 310 }),
  oat: Object.freeze({ minTemperatureC: -9.4, maxTemperatureC: 15.8, minRainfallMm: 140, maxRainfallMm: 400 }),
  rye: Object.freeze({ minTemperatureC: -9.4, maxTemperatureC: 8.6, minRainfallMm: 100, maxRainfallMm: 350 }),
  maize: Object.freeze({ minTemperatureC: -9.4, maxTemperatureC: 23, minRainfallMm: 300, maxRainfallMm: 500 }),
  wheat: Object.freeze({ minTemperatureC: -9.4, maxTemperatureC: 15.8, minRainfallMm: 100, maxRainfallMm: 400 }),
  rice: Object.freeze({ minTemperatureC: 8.6, maxTemperatureC: 40, minRainfallMm: 200, maxRainfallMm: 500 }),
  beet: Object.freeze({ minTemperatureC: -13, maxTemperatureC: 23, minRainfallMm: 70, maxRainfallMm: 300 }),
  cabbage: Object.freeze({ minTemperatureC: -13, maxTemperatureC: 23, minRainfallMm: 60, maxRainfallMm: 280 }),
  carrot: Object.freeze({ minTemperatureC: -13, maxTemperatureC: 23, minRainfallMm: 100, maxRainfallMm: 400 }),
  garlic: Object.freeze({ minTemperatureC: -5.8, maxTemperatureC: 15.8, minRainfallMm: 60, maxRainfallMm: 310 }),
  onion: Object.freeze({ minTemperatureC: -7.6, maxTemperatureC: 21.2, minRainfallMm: 100, maxRainfallMm: 390 }),
  potato: Object.freeze({ minTemperatureC: -9.4, maxTemperatureC: 15.8, minRainfallMm: 200, maxRainfallMm: 420 }),
  squash: Object.freeze({ minTemperatureC: -9.4, maxTemperatureC: 19.4, minRainfallMm: 90, maxRainfallMm: 390 }),
  tomato: Object.freeze({ minTemperatureC: 1.4, maxTemperatureC: 40, minRainfallMm: 120, maxRainfallMm: 390 }),
  red_bell_pepper: Object.freeze({ minTemperatureC: 12.2, maxTemperatureC: 40, minRainfallMm: 190, maxRainfallMm: 450 }),
  yellow_bell_pepper: Object.freeze({ minTemperatureC: 12.2, maxTemperatureC: 40, minRainfallMm: 190, maxRainfallMm: 450 }),
  pumpkin: Object.freeze({ minTemperatureC: -9.4, maxTemperatureC: 23, minRainfallMm: 120, maxRainfallMm: 390 }),
  melon: Object.freeze({ minTemperatureC: 5, maxTemperatureC: 40, minRainfallMm: 200, maxRainfallMm: 500 }),
  canola: Object.freeze({ minTemperatureC: -13, maxTemperatureC: 3.2, minRainfallMm: 120, maxRainfallMm: 320 }),
  radish: Object.freeze({ minTemperatureC: -11.2, maxTemperatureC: 6.8, minRainfallMm: 190, maxRainfallMm: 410 }),
  alfalfa: Object.freeze({ minTemperatureC: -14.8, maxTemperatureC: 5, minRainfallMm: 240, maxRainfallMm: 480 }),
  jute: Object.freeze({ minTemperatureC: 1.4, maxTemperatureC: 19.4, minRainfallMm: 100, maxRainfallMm: 410 }),
  papyrus: Object.freeze({ minTemperatureC: 12.2, maxTemperatureC: 40, minRainfallMm: 310, maxRainfallMm: 500 }),
  sugarcane: Object.freeze({ minTemperatureC: 17.6, maxTemperatureC: 40, minRainfallMm: 160, maxRainfallMm: 500 })
});

export function getWildCropHabitatRequirements(cropId) {
  return typeof cropId === "string" ? WILD_CROP_HABITATS[cropId] ?? null : null;
}

export function isWildCropSuitableForClimate(cropId, averageTemperatureC, averageRainfallMm) {
  const range = getWildCropHabitatRequirements(cropId);
  if (!range || !Number.isFinite(averageTemperatureC) || !Number.isFinite(averageRainfallMm)) return false;
  return averageTemperatureC >= range.minTemperatureC
    && averageTemperatureC <= range.maxTemperatureC
    && averageRainfallMm >= range.minRainfallMm
    && averageRainfallMm <= range.maxRainfallMm;
}

export function getWildCropsForClimate(averageTemperatureC, averageRainfallMm) {
  if (!Number.isFinite(averageTemperatureC) || !Number.isFinite(averageRainfallMm)) return [];
  return Object.keys(WILD_CROP_HABITATS).filter(cropId =>
    isWildCropSuitableForClimate(cropId, averageTemperatureC, averageRainfallMm)
  );
}


/**
 * Keeps every newly generated position in a natural patch on one crop species.
 * Existing plants can seed the lock when a partially generated patch is resumed.
 */
export function createWildCropPatchSpeciesLock(initialCropId = null) {
  let cropId = getWildCropHabitatRequirements(initialCropId) ? initialCropId : null;

  return Object.freeze({
    get cropId() {
      return cropId;
    },
    adoptExisting(existingCropId) {
      if (cropId !== null) return cropId === existingCropId;
      if (!getWildCropHabitatRequirements(existingCropId)) return false;
      cropId = existingCropId;
      return true;
    },
    select(candidateCropId, averageTemperatureC, averageRainfallMm) {
      if (cropId !== null) return cropId === candidateCropId
        && isWildCropSuitableForClimate(cropId, averageTemperatureC, averageRainfallMm);
      if (!isWildCropSuitableForClimate(candidateCropId, averageTemperatureC, averageRainfallMm)) return false;
      cropId = candidateCropId;
      return true;
    },
    isSuitable(averageTemperatureC, averageRainfallMm) {
      return cropId !== null
        && isWildCropSuitableForClimate(cropId, averageTemperatureC, averageRainfallMm);
    }
  });
}
