const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const asRecord = value => value && typeof value === "object" && !Array.isArray(value) ? value : {};
const finiteOr = (value, fallback) => { if (value == null || (typeof value === "string" && value.trim() === "")) return fallback; try { const number = Number(value); return Number.isFinite(number) ? number : fallback; } catch { return fallback; } };

// Mirrors TFC 1.21.x FarmlandBlock.isSourceBlockPresent(): hydrating fluid
// within the cost-5 search window (same level: 4 blocks; one below: 2 blocks).
export const TFC_FARMLAND_WATER_SCAN_OFFSETS = Object.freeze(
  [-1, 0].flatMap(y => Array.from({ length: 9 }, (_, zIndex) =>
    Array.from({ length: 9 }, (_, xIndex) => ({ x: xIndex - 4, y, z: zIndex - 4 }))
  ).flat()).filter(({ x, y, z }) => Math.max(Math.abs(x), Math.abs(z)) - 2 * y < 5)
    .sort((a, b) => (Math.max(Math.abs(a.x), Math.abs(a.z)) - 2 * a.y) - (Math.max(Math.abs(b.x), Math.abs(b.z)) - 2 * b.y))
);

/** TFC farmland hydration: up to 60 from rainfall plus a 40-point nearby-water boost. */
// Bedrock block IDs corresponding to the official TFC hydration tags currently represented by this pack.
const SOIL_HYDRATION_MULTIPLIERS = Object.freeze({
  "minecraft:clay": 2,
  "minecraft:sand": 0.5,
  "minecraft:red_sand": 0.5,
  "minecraft:gravel": 0.5
});

export function getSoilHydrationMultiplier(substrateBlockId) {
  return SOIL_HYDRATION_MULTIPLIERS[String(substrateBlockId ?? "")] ?? 1;
}

/** TFC maps instantaneous annual rainfall (0..600 mm/year) to 0..60 hydration. */
export function calculateTfcRainHydration(rainfallMm) {
  return Math.floor(clamp(finiteOr(rainfallMm, 0), 0, 600) / 10);
}

export function calculateFarmlandHydration(rainHydration, hasWaterSource, soilMultiplier = 1) {
  const rain = clamp(finiteOr(rainHydration, 0), 0, 60);
  const multiplier = clamp(finiteOr(soilMultiplier, 1), 0.5, 2);
  const waterBoost = hasWaterSource === true ? 40 : 0;
  return Math.floor(clamp((rain + waterBoost) * multiplier, 0, 100));
}

export const SOIL_FERTILITY_MULTIPLIERS = Object.freeze({
  entisol: 1.0, andisol: 1.1, fluvisol: 1.1, alfisol: 1.1,
  mollisol: 1.2, podzol: 0.9, aridisol: 0.9, oxisol: 0.8
});

export function getSoilFertilityMultiplier(soilInput = {}) {
  const soil = asRecord(soilInput);
  return SOIL_FERTILITY_MULTIPLIERS[soil.fertilityClass] ?? 1.0;
}

export function createSoilState(input = {}) {
  input = asRecord(input);
  return {
    hydration: clamp(finiteOr(input.hydration, 50), 0, 100),
    // Cached farmland water-source lookup; null triggers a runtime lookup for legacy soil records.
    waterSourcePresent: typeof input.waterSourcePresent === "boolean" ? input.waterSourcePresent : null,
    nitrogen: clamp(finiteOr(input.nitrogen, 50), 0, 100),
    phosphorus: clamp(finiteOr(input.phosphorus, 50), 0, 100),
    potassium: clamp(finiteOr(input.potassium, 50), 0, 100),
    soilType: input.soilType ?? "loam",
    fertilityClass: Object.hasOwn(SOIL_FERTILITY_MULTIPLIERS, input.fertilityClass) ? input.fertilityClass : "entisol",
    rainfallMultiplier: clamp(finiteOr(input.rainfallMultiplier, 1), 0, 2),
    // Null means regional climate has not been supplied by world-generation data yet.
    annualRainfallMm: input.annualRainfallMm == null ? null : clamp(finiteOr(input.annualRainfallMm, 0), 0, 500),
    // Until terrain/climate generation supplies regional values, neutral variance avoids inventing a universal monsoon pattern.
    rainfallVariance: clamp(finiteOr(input.rainfallVariance, 0), -1, 1),
    lastUpdateGameTick: input.lastUpdateGameTick == null ? null : Math.max(0, finiteOr(input.lastUpdateGameTick, 0))
  };

}


/**
 * Attach authoritative regional climate output to persistent soil state.
 * The climate sampler must receive real geographic context upstream; this
 * adapter deliberately does not invent annual rainfall or coastal variance.
 */
export function applyRegionalClimateToSoil(soilInput, regionalClimate) {
  const climate = asRecord(regionalClimate);
  const annualRainfallMm = climate.averageRainfall;
  const rainfallVariance = climate.rainfallVariance;
  if (!Number.isFinite(annualRainfallMm) || annualRainfallMm < 0 || annualRainfallMm > 500) {
    throw new RangeError("regional climate averageRainfall must be within 0..500 mm");
  }
  if (!Number.isFinite(rainfallVariance) || rainfallVariance < -1 || rainfallVariance > 1) {
    throw new RangeError("regional climate rainfallVariance must be within -1..1");
  }
  return createSoilState({ ...createSoilState(soilInput), annualRainfallMm, rainfallVariance });
}

export function evaluateCropGrowth(profile, environment, soilInput) {
  profile = asRecord(profile);
  environment = asRecord(environment);
  const soil = createSoilState(soilInput);
  // Unknown climate data must never be silently converted to 15 C: that can
  // make crops grow in unloaded/unsupported biomes. Pause growth until a real
  // temperature sample is available, but do not kill a crop for missing data.
  const temperatureKnown = Number.isFinite(environment.temperatureC);
  const temperature = temperatureKnown ? environment.temperatureC : null;
  const minT = finiteOr(profile.minTemperatureC, -Infinity);
  const maxT = finiteOr(profile.maxTemperatureC, Infinity);
  const minH = finiteOr(profile.minHydration, 0);
  const maxH = finiteOr(profile.maxHydration, 100);
  const failures = [];
  if (!temperatureKnown) failures.push("temperature_unknown");
  else if (temperature < minT || temperature > maxT) failures.push("temperature");
  if (soil.hydration < minH || soil.hydration > maxH) failures.push("hydration");

  const nutrientDemand = profile.nutrientDemand && typeof profile.nutrientDemand === "object" && !Array.isArray(profile.nutrientDemand)
    ? profile.nutrientDemand
    : (profile.preferredNutrient ? { [profile.preferredNutrient]: finiteOr(profile.optimalNutrient, 50) } : {});
  const nutrientFactors = Object.entries(nutrientDemand).map(([nutrient, demand]) =>
    clamp((soil[nutrient] ?? 0) / Math.max(1, finiteOr(demand, 1)), 0, 1)
  );
  const nutrientFactor = nutrientFactors.length
    ? nutrientFactors.reduce((sum, value) => sum + value, 0) / nutrientFactors.length
    : 1;
  const suitable = failures.length === 0;
  // Bedrook approximation of TFC's separate "growing" and "healthy" climate checks.
  // The wider band prevents a brief marginal climate excursion from killing a crop immediately.
  const temperatureWiggle = Math.max(2, (maxT - minT) * 0.1);
  const hydrationWiggle = Math.max(5, (maxH - minH) * 0.1);
  // Missing climate pauses only the temperature check. Hydration remains
  // authoritative, otherwise a dry crop could be kept alive indefinitely
  // whenever biome sampling is unavailable.
  const temperatureHealthy = !temperatureKnown ||
    (temperature >= minT - temperatureWiggle && temperature <= maxT + temperatureWiggle);
  const hydrationHealthy =
    soil.hydration >= minH - hydrationWiggle && soil.hydration <= maxH + hydrationWiggle;
  const healthy = temperatureHealthy && hydrationHealthy;
  const hydrationMidpoint = (minH + maxH) / 2;
  const hydrationFactor = suitable
    ? clamp(1 - Math.abs(soil.hydration - hydrationMidpoint) / Math.max(1, maxH - minH), 0.5, 1)
    : 0;
  // Nutrients improve growth rate but do not prevent growth when depleted.
  const growthMultiplier = suitable ? (0.35 + 0.65 * nutrientFactor) * hydrationFactor : 0;
  return { suitable, growing: suitable, healthy, temperatureKnown, failures, growthMultiplier, nutrientFactor, soil };
}

export function advanceSoilHydration(soilInput, elapsedHours, options = {}) {
  const { rainfallMm = 0, evaporationPerHour = 0.15, shadeFactor = 1 } = asRecord(options);
  const soil = createSoilState(soilInput);
  const hours = Math.max(0, finiteOr(elapsedHours, 0));
  const rain = Math.max(0, finiteOr(rainfallMm, 0));
  const evaporation = Math.max(0, finiteOr(evaporationPerHour, 0));
  const shade = clamp(finiteOr(shadeFactor, 1), 0, 1.5);
  soil.hydration = clamp(soil.hydration + rain - hours * evaporation * shade, 0, 100);
  return soil;
}

export function applyNutrientUptake(soilInput, nutrient, amount) {
  const soil = createSoilState(soilInput);
  if (!["nitrogen", "phosphorus", "potassium"].includes(nutrient)) throw new Error("Invalid soil nutrient");
  soil[nutrient] = clamp(soil[nutrient] - Math.max(0, finiteOr(amount, 0)), 0, 100);
  return soil;
}

export function applyFertilizer(soilInput, fertilizerInput = {}) {
  const soil = createSoilState(soilInput);
  const fertilizer = fertilizerInput && typeof fertilizerInput === "object" ? fertilizerInput : {};
  const multiplier = getSoilFertilityMultiplier(soil);
  for (const nutrient of ["nitrogen", "phosphorus", "potassium"]) {
    const supplied = Math.max(0, finiteOr(fertilizer[nutrient], 0));
    soil[nutrient] = clamp(soil[nutrient] + supplied * multiplier, 0, 100);
  }
  return soil;
}

export function advanceCropStage(stage, maxStage, growthPoints, threshold = 100) {
  if (!Number.isFinite(threshold) || threshold <= 0) throw new RangeError("threshold must be positive");
  const maximum = Math.max(0, Math.floor(finiteOr(maxStage, 0)));
  const current = clamp(Math.floor(finiteOr(stage, 0)), 0, maximum);
  const points = Math.max(0, finiteOr(growthPoints, 0));
  const gained = Math.floor(points / threshold);
  return { stage: Math.min(maximum, current + gained), remainder: points % threshold, mature: current + gained >= maximum };
}

export function calculateCropGrowthPoints(profile, environment, soilInput, elapsedHours, basePointsPerHour = 1) {
  const hours = Math.max(0, finiteOr(elapsedHours, 0));
  const rate = Math.max(0, finiteOr(basePointsPerHour, 1));
  const evaluation = evaluateCropGrowth(profile, environment, soilInput);
  return { ...evaluation, growthPoints: hours * rate * evaluation.growthMultiplier };
}

export function advanceSoilDay(input,options={}){const {rainfallMm=0,evaporation=2,nutrientLeaching=0.2}=asRecord(options);const soil=createSoilState(input);soil.hydration=clamp(soil.hydration+Math.max(0,finiteOr(rainfallMm,0))-Math.max(0,finiteOr(evaporation,0)),0,100);for(const key of ["nitrogen","phosphorus","potassium"])soil[key]=clamp(soil[key]-Math.max(0,finiteOr(nutrientLeaching,0)),0,100);return soil;}
export function applySoilCompost(input, options = {}) {
  const compost = options && typeof options === "object" ? options : {};
  return applyFertilizer(input, {
    nitrogen: compost.nitrogen ?? 20,
    phosphorus: compost.phosphorus ?? 0,
    potassium: compost.potassium ?? 20
  });
}

const SOIL_TYPE_BY_BLOCK = Object.freeze({
  "minecraft:clay": "clay",
  "minecraft:mud": "silt",
  "minecraft:dirt": "loam",
  "minecraft:grass_block": "loam",
  "minecraft:coarse_dirt": "loam",
  "minecraft:rooted_dirt": "loam",
  "minecraft:podzol": "loam",
});

export function inferSoilTypeFromBlockId(blockId) {
  return SOIL_TYPE_BY_BLOCK[String(blockId ?? "")] ?? "loam";
}

// Three Bedrock growth stages represent one normalized TFC crop-growth unit.
export const CROP_GROWTH_POINTS_PER_HOUR = (3 * 100) / 576;

/** Allocate accumulated growth points to the remaining crop lifetime (0..1). */
export function calculateCropGrowthAllocation(ageInput, progressInput, growthPointsInput, maxStageInput = 3, thresholdInput = 100) {
  const maxStage = Math.max(0, Math.floor(finiteOr(maxStageInput, 3)));
  const age = clamp(Math.floor(finiteOr(ageInput, 0)), 0, maxStage);
  const threshold = Math.max(0.0001, finiteOr(thresholdInput, 100));
  const progress = clamp(finiteOr(progressInput, 0), 0, threshold);
  const remainingGrowthPoints = Math.max(0, (maxStage - age) * threshold - progress);
  const appliedGrowthPoints = Math.min(remainingGrowthPoints, Math.max(0, finiteOr(growthPointsInput, 0)));
  return {
    remainingGrowthPoints,
    appliedGrowthPoints,
    growthDelta: maxStage > 0 ? appliedGrowthPoints / (maxStage * threshold) : 0
  };
}

export function advanceCropGrowthProgress(currentProgress, growthMultiplier, growthPointsPerTick = 25, threshold = 100) {
  if (!Number.isFinite(growthPointsPerTick) || growthPointsPerTick <= 0) throw new RangeError("growthPointsPerTick must be positive");
  if (!Number.isFinite(threshold) || threshold <= 0) throw new RangeError("threshold must be positive");
  const current = clamp(finiteOr(currentProgress, 0), 0, threshold);
  const multiplier = clamp(finiteOr(growthMultiplier, 0), 0, 1);
  const total = current + multiplier * growthPointsPerTick;
  const stagesAdvanced = Math.floor(total / threshold);
  return { progress: total % threshold, stageAdvanced: stagesAdvanced > 0, stagesAdvanced };
}

/**
 * TFC-inspired nutrient exchange. Soil nutrient units are 0..100 in Bedrook;
 * crop demand is a lifetime absorption budget. The 288-hour budget is a Bedrook
 * time-scale approximation of TFC's 1/(12 calendar days) consumption constant.
 */
/**
 * TFC yield satisfaction combines available NPK with the total-growth /
 * actual-growth ratio. The runtime supplies totalGrowthDelta from elapsed
 * baseline growth plus the nutrient-uptake bonus, using the active-growth
 * window for harvest quality so time after maturity is excluded.
 */
/** Estimate TFC's total growth delta: baseline growth plus nutrient-uptake bonus. */
export function calculateCropTotalGrowthDelta(baseGrowthDelta, totalConsumed, nutrientsForGrowth) {
  const base = Math.max(0, finiteOr(baseGrowthDelta, 0));
  const consumed = Math.max(0, finiteOr(totalConsumed, 0));
  const capacity = Math.max(0, finiteOr(nutrientsForGrowth, 0));
  return base + (capacity > 0 ? (consumed / capacity) * 0.5 : 0);
}

export function calculateCropNutrientSatisfaction(totalAvailable, totalRequired, growthDelta, totalGrowthDelta = growthDelta) {
  const growth = Math.max(0, finiteOr(growthDelta, 0));
  const required = Math.max(0, finiteOr(totalRequired, 0));
  if (growth <= 0) return 1;
  if (required <= 0) return 0;
  const available = Math.max(0, finiteOr(totalAvailable, 0));
  const growthRatio = Math.max(0, finiteOr(totalGrowthDelta, growth)) / growth;
  return clamp(growthRatio * available / required, 0, 1);
}

export function advanceCropNutrientCycle(soilInput, profileInput = {}, elapsedHours = 0, growthDelta = 0, absorbedInput = {}) {
  const soil = createSoilState(soilInput);
  const profile = profileInput && typeof profileInput === "object" ? profileInput : {};
  const absorbedState = absorbedInput && typeof absorbedInput === "object" ? absorbedInput : {};
  const demand = profile.nutrientDemand && typeof profile.nutrientDemand === "object" ? profile.nutrientDemand : {};
  const effects = profile.nutrientEffects && typeof profile.nutrientEffects === "object" ? profile.nutrientEffects : {};
  const hours = Math.max(0, finiteOr(elapsedHours, 0));
  const growth = Math.max(0, finiteOr(growthDelta, 0));
  const absorbed = { nitrogen: 0, phosphorus: 0, potassium: 0 };
  const consumed = { nitrogen: 0, phosphorus: 0, potassium: 0 };
  const required = { nitrogen: 0, phosphorus: 0, potassium: 0 };
  const available = { nitrogen: 0, phosphorus: 0, potassium: 0 };
  const multiplier = getSoilFertilityMultiplier(soil);
  let totalConsumed = 0, totalRequired = 0, totalAvailable = 0;
  for (const nutrient of ["nitrogen", "phosphorus", "potassium"]) {
    const capacity = Math.max(0, finiteOr(demand[nutrient], 0));
    const already = Math.min(capacity, Math.max(0, finiteOr(absorbedState[nutrient], 0)));
    // TFC CropHelpers consumes nutrients while the crop exists, even when
    // climate or hydration prevents growth. Only nutrient production is growth-gated.
    const need = Math.min(Math.max(0, capacity - already), capacity * hours / 288);
    const stock = soil[nutrient];
    const taken = Math.min(stock, need);
    soil[nutrient] = clamp(stock - taken, 0, 100);
    absorbed[nutrient] = already + taken;
    consumed[nutrient] = taken;
    required[nutrient] = need;
    available[nutrient] = stock;
    totalConsumed += taken;
    totalRequired += need;
    totalAvailable += Math.min(stock, capacity);
  }
  const satisfaction = growth <= 0 || totalRequired <= 0 ? 0 : clamp(totalConsumed / totalRequired, 0, 1);
  // Positive profile effects replenish soil; negative effects are represented by demand/uptake above.
  for (const nutrient of ["nitrogen", "phosphorus", "potassium"]) {
    const supplyEfficiency = 0.3 + 0.7 * satisfaction;
    const supplied = Math.max(0, finiteOr(effects[nutrient], 0)) * growth * multiplier * supplyEfficiency;
    soil[nutrient] = clamp(soil[nutrient] + supplied, 0, 100);
  }
  return { soil, absorbed, consumed, required, available, satisfaction, totalConsumed, totalRequired, totalAvailable };
}

export function applyCropNutrientEffects(soilInput, effects = {}, intensity = 1) {
  effects = asRecord(effects);
  const soil = createSoilState(soilInput);
  const scale = Math.max(0, finiteOr(intensity, 1));
  const fertilityMultiplier = getSoilFertilityMultiplier(soil);
  for (const nutrient of ["nitrogen", "phosphorus", "potassium"]) {
    const change = finiteOr(effects[nutrient], 0) * scale;
    const adjustedChange = change > 0 ? change * fertilityMultiplier : change;
    soil[nutrient] = clamp(soil[nutrient] + adjustedChange, 0, 100);
  }
  return soil;
}

const SOIL_FERTILITY_BY_BIOME = Object.freeze({
  "minecraft:basalt_deltas": "andisol"
});

export function inferSoilFertilityClassFromBiomeId(biomeId) {
  const id = String(biomeId ?? "").toLowerCase();
  if (SOIL_FERTILITY_BY_BIOME[id]) return SOIL_FERTILITY_BY_BIOME[id];
  if (id.includes("volcanic")) return "andisol";
  if (id.includes("river")) return "fluvisol";
  if (id.includes("jungle") || id.includes("mangrove")) return "oxisol";
  if (id.includes("desert") || id.includes("badlands") || id.includes("savanna")) return "aridisol";
  if (id.includes("taiga") || id.includes("grove") || id.includes("pine")) return "podzol";
  if (id.includes("forest") || id.includes("birch") || id.includes("cherry")) return "alfisol";
  if (id.includes("snowy_plains") || id.includes("ice_spikes") || id.includes("meadow")) return "mollisol";
  return "entisol";
}

/** Accumulate nutrient satisfaction weighted by actual crop growth, as TFC does for yield. */
export function accumulateCropYieldQuality(previousQuality, previousWeight, nutrientSatisfaction, growthWeight) {
  const weight = Math.max(0, finiteOr(previousWeight, 0));
  const addedWeight = Math.max(0, finiteOr(growthWeight, 0));
  const quality = clamp(finiteOr(nutrientSatisfaction, 0), 0, 1);
  if (addedWeight <= 0) return { quality: clamp(finiteOr(previousQuality, 1), 0, 1), weight };
  const totalWeight = weight + addedWeight;
  const totalQuality = clamp(finiteOr(previousQuality, 1), 0, 1) * weight + quality * addedWeight;
  return { quality: totalQuality / totalWeight, weight: totalWeight };
}

/** TFC default crop loot interpolates from 0 to a random integer in [6, 10]. */
export function calculateStandardCropYield(nutrientQuality, randomValue = Math.random()) {
  const quality = clamp(finiteOr(nutrientQuality, 1), 0, 1);
  const randomMax = 6 + clamp(Math.floor(finiteOr(randomValue, 0) * 5), 0, 4);
  return Math.floor((0.2 + 0.8 * quality) * randomMax);
}

/** TFC pickable crops yield floor(lerp(yield, 1, 5) + random(0, 1)). */
export function calculatePickableCropYield(nutrientYield, randomValue = Math.random()) {
  const quality = clamp(finiteOr(nutrientYield, 1), 0, 1);
  const randomBonus = clamp(Math.floor(finiteOr(randomValue, 0) * 2), 0, 1);
  return Math.floor(1 + 4 * quality + randomBonus);
}

/** TFC's crop yield factor interpolates from 20% to 100% based on accumulated nutrient satisfaction. */
export function calculateCropYield(baseYield, nutrientFactor) {
  const base = Math.max(1, Math.floor(finiteOr(baseYield, 1)));
  const quality = clamp(finiteOr(nutrientFactor, 1), 0, 1);
  return Math.max(1, Math.floor(base * (0.2 + 0.8 * quality)));
}


/** Validate crop-specific requirements before consuming a seed. */
export function evaluateCropPlantingConditions(profile = {}, environment = {}) {
  profile = asRecord(profile);
  environment = asRecord(environment);
  const failures = [];
  const requiredSpace = profile.twoBlock === true && profile.requiresStick !== true ? 2 : 1;
  // Runtime callers always provide measured space; pure-service callers without an environment use the required default.
  const availableSpace = Math.max(0, Math.floor(finiteOr(environment.availableSpace, requiredSpace)));
  if (availableSpace < requiredSpace) failures.push("insufficient_space");
  if (profile.requiresWater === true && environment.hasFreshWater !== true) failures.push("fresh_water_required");
  return { suitable: failures.length === 0, failures, requiredSpace };
}

/** Convert elapsed in-game ticks to hours (a 24,000-tick Minecraft day has 24 game hours). */
export function calculateElapsedSoilHours(previousGameTick, currentGameTick) {
  const current = Math.max(0, finiteOr(currentGameTick, 0));
  if (previousGameTick == null) return 0;
  const previous = finiteOr(previousGameTick, NaN);
  if (!Number.isFinite(previous)) return 0;
  return Math.max(0, current - Math.max(0, previous)) / 1000;
}

/** Resolve the surviving half of a two-block crop when either half is broken. */
export function resolveTwoBlockCropBreak({ part = "lower", cropType = "", age = 0, otherCropType = null, otherPart = null, otherAge = 0 } = {}) {
  const normalizedPart = part === "upper" ? "upper" : "lower";
  const expectedOtherPart = normalizedPart === "upper" ? "lower" : "upper";
  const matches = typeof cropType === "string" && cropType.length > 0
    && otherCropType === cropType && otherPart === expectedOtherPart;
  const ownAge = Math.max(0, Math.floor(finiteOr(age, 0)));
  const counterpartAge = Math.max(0, Math.floor(finiteOr(otherAge, ownAge)));
  return {
    anchorYOffset: normalizedPart === "upper" ? -1 : 0,
    counterpartYOffset: normalizedPart === "upper" ? -1 : 1,
    expectedOtherPart,
    counterpartMatches: matches,
    harvestAge: normalizedPart === "upper" && matches ? counterpartAge : ownAge
  };
}

/** A crop can only be harvested while its current growth stage is ready. */
export function canHarvestCrop(profile = {}, ageInput = 0) {
  profile = asRecord(profile);
  const age = Math.max(0, Math.floor(finiteOr(ageInput, 0)));
  if (profile.spreading === true) return false;
  const stages = Number.isInteger(profile.growthStages) && profile.growthStages >= 2 ? profile.growthStages : 4;
  const firstHarvestAge = Number.isInteger(profile.firstHarvestAge) ? profile.firstHarvestAge : stages - 1;
  return age >= firstHarvestAge;
}


/** Advance the crop's TFC-inspired expiry meter using the growth potential left after actual growth. */
export function advanceCropLifecycle(expiryInput, elapsedHours, options = {}) {
  const {
    growing = false, healthy = true, mature = false, matureElapsedHours = 0,
    expiryLimit: rawExpiryLimit = 2, totalGrowthDelta: rawTotalGrowthDelta,
    growthDelta: rawGrowthDelta
  } = asRecord(options);
  const limit = Math.max(0.01, finiteOr(rawExpiryLimit, 2));
  const expiry = clamp(finiteOr(expiryInput, 0), 0, limit);
  const hours = Math.max(0, finiteOr(elapsedHours, 0));
  if (!healthy) return { expiry: limit, expired: true, expiryDelta: limit - expiry };

  // Java TFC calculates one total growth potential, spends the portion that
  // became real crop growth, then allocates the remainder to expiry.
  // Keep the old elapsed-hours fallback for older callers and saved test fixtures.
  let expiryDelta;
  if (rawTotalGrowthDelta !== undefined) {
    const totalGrowthDelta = Math.max(0, finiteOr(rawTotalGrowthDelta, 0));
    const actualGrowthDelta = clamp(finiteOr(rawGrowthDelta, 0), 0, totalGrowthDelta);
    expiryDelta = totalGrowthDelta - actualGrowthDelta;
  } else {
    const expiryHours = !growing || mature ? hours : Math.min(hours, Math.max(0, finiteOr(matureElapsedHours, 0)));
    expiryDelta = expiryHours / 576;
  }
  const nextExpiry = Math.min(limit, expiry + expiryDelta);
  return { expiry: nextExpiry, expired: nextExpiry >= limit, expiryDelta };
}


/** TFC 1.21.x crops only allocate growth when raw light is at least 12. */
export function canCropGrowAtLightLevel(lightLevel) {
  return Number.isFinite(lightLevel) && lightLevel >= 12;
}
