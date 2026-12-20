/**
 * TFC-Bedrook climate calculations.
 *
 * Pure functions: no Minecraft API imports, so the model can be tested in Node
 * before it is connected to Bedrock events. Units are explicit:
 * temperature = degrees Celsius; hydration = normalized 0..100;
 * rainfall = source-profile units until the TFC-to-Bedrock scale is calibrated.
 */

const DEFAULTS = Object.freeze({
  yearLengthDays: 96,
  lapseRateCPerKm: 6.5,
  summerPeakDayFraction: 0.5,
});

function finite(value, name) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`);
  }
  return value;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Calculate local temperature from annual mean, seasonal amplitude and height.
 * Day zero is the winter solstice; the seasonal curve peaks halfway through
 * the configured year. This is a gameplay approximation, not a claim of exact
 * TFC climate-engine parity.
 */
export function calculateTemperatureC({
  meanAnnualTempC,
  seasonalAmplitudeC = 0,
  dayOfYear,
  elevationM = 0,
  yearLengthDays = DEFAULTS.yearLengthDays,
  lapseRateCPerKm = DEFAULTS.lapseRateCPerKm,
}) {
  const mean = finite(meanAnnualTempC, "meanAnnualTempC");
  const amplitude = finite(seasonalAmplitudeC, "seasonalAmplitudeC");
  const day = finite(dayOfYear, "dayOfYear");
  const elevation = finite(elevationM, "elevationM");
  const yearLength = finite(yearLengthDays, "yearLengthDays");
  const lapseRate = finite(lapseRateCPerKm, "lapseRateCPerKm");

  if (yearLength <= 0) throw new RangeError("yearLengthDays must be > 0");
  if (amplitude < 0) throw new RangeError("seasonalAmplitudeC must be >= 0");
  if (lapseRate < 0) throw new RangeError("lapseRateCPerKm must be >= 0");

  const phase = (day / yearLength - DEFAULTS.summerPeakDayFraction) * 2 * Math.PI;
  const seasonalOffset = amplitude * Math.cos(phase);
  const altitudeOffset = -(elevation / 1000) * lapseRate;
  return mean + seasonalOffset + altitudeOffset;
}

/**
 * Returns "optimal", "marginal", or "unsuitable".
 * Wiggle ranges soften the edge of the source TFC climate interval.
 */
export function evaluateCropClimate(profile, climate) {
  if (!profile || !climate) throw new TypeError("profile and climate are required");

  const temperature = finite(climate.temperatureC, "climate.temperatureC");
  const hydration = finite(climate.hydration, "climate.hydration");
  const tempWiggle = profile.temperatureWiggleC ?? 0;
  const hydrationWiggle = profile.hydrationWiggle ?? 0;

  const values = [
    ["minTemperatureC", "maxTemperatureC", temperature, tempWiggle],
    ["minHydration", "maxHydration", hydration, hydrationWiggle],
  ];

  let marginal = false;
  const reasons = [];
  for (const [minKey, maxKey, value, wiggle] of values) {
    const min = finite(profile[minKey], `profile.${minKey}`);
    const max = finite(profile[maxKey], `profile.${maxKey}`);
    if (min > max) throw new RangeError(`${minKey} cannot exceed ${maxKey}`);
    if (value < min - wiggle || value > max + wiggle) {
      reasons.push(value < min ? minKey : maxKey);
      return { status: "unsuitable", reasons };
    }
    if (value < min || value > max) {
      marginal = true;
      reasons.push(value < min ? `low_${minKey}` : `high_${maxKey}`);
    }
  }
  return { status: marginal ? "marginal" : "optimal", reasons };
}

/**
 * Tests the environmental constraints present in a fauna profile.
 * Missing/null profile limits mean "no limit specified", never zero.
 */
export function evaluateFaunaHabitat(profile, environment) {
  if (!profile || !environment) throw new TypeError("profile and environment are required");
  const failures = [];
  const checks = [
    ["minTemperatureC", "temperatureC", (limit, actual) => actual >= limit],
    ["maxTemperatureC", "temperatureC", (limit, actual) => actual <= limit],
    ["minRainfall", "rainfall", (limit, actual) => actual >= limit],
    ["maxRainfall", "rainfall", (limit, actual) => actual <= limit],
    ["minBelowSeaLevel", "belowSeaLevel", (limit, actual) => actual >= limit],
    ["maxBrightness", "brightness", (limit, actual) => actual <= limit],
  ];

  for (const [limitKey, actualKey, predicate] of checks) {
    const limit = profile[limitKey];
    if (limit === undefined || limit === null) continue;
    const actual = finite(environment[actualKey], `environment.${actualKey}`);
    if (!predicate(finite(limit, `profile.${limitKey}`), actual)) failures.push(limitKey);
  }

  // ForestType ordering is intentionally not inferred here. TFC's edge/normal
  // labels need an explicit source-enum mapping before min/max are evaluated.
  if (profile.waterType && environment.waterType !== profile.waterType) {
    failures.push("waterType");
  }

  return { suitable: failures.length === 0, failures };
}

export function normalizeHydration(value) {
  return clamp(finite(value, "hydration"), 0, 100);
}

/**
 * Estimate ambient temperature from the 96-day seasonal cycle and time of day.
 * Bedrock time is a global clock; regional climate and altitude are added later.
 */
export function calculateAmbientTemperatureC({
  meanAnnualTempC,
  seasonalAmplitudeC = 0,
  dayOfYear,
  timeOfDay = 12000,
  elevationM = 0,
  diurnalAmplitudeC = 3,
  yearLengthDays = DEFAULTS.yearLengthDays,
}) {
  const time = finite(timeOfDay, "timeOfDay");
  const dailyAmplitude = finite(diurnalAmplitudeC, "diurnalAmplitudeC");
  if (time < 0 || time > 24000) throw new RangeError("timeOfDay must be between 0 and 24000");
  if (dailyAmplitude < 0) throw new RangeError("diurnalAmplitudeC must be >= 0");
  const seasonal = calculateTemperatureC({
    meanAnnualTempC,
    seasonalAmplitudeC,
    dayOfYear,
    elevationM,
    yearLengthDays,
  });
  const dailyPhase = (time / 24000 - 0.5) * 2 * Math.PI;
  return seasonal + Math.cos(dailyPhase) * dailyAmplitude;
}

const TFC_MONTHS_JA = Object.freeze(["1月","2月","3月","4月","5月","6月","7月","8月","9月","10月","11月","12月"]);
const TFC_SEASONS_JA = Object.freeze(["冬","冬","春","春","春","夏","夏","夏","秋","秋","秋","冬"]);

/** Map the 96-day Bedrock year to TFC's 12 eight-day months. */
export function getTfcCalendarDate(dayOfYear) {
  const day = Math.floor(finite(dayOfYear, "dayOfYear"));
  const normalized = ((day % DEFAULTS.yearLengthDays) + DEFAULTS.yearLengthDays) % DEFAULTS.yearLengthDays;
  const monthIndex = Math.floor(normalized / 8);
  return {
    dayOfYear: normalized,
    monthIndex,
    monthName: TFC_MONTHS_JA[monthIndex],
    dayOfMonth: (normalized % 8) + 1,
    season: TFC_SEASONS_JA[monthIndex],
  };
}

export function getSeasonName(dayOfYear) {
  return getTfcCalendarDate(dayOfYear).season;
}


/**
 * Approximate regional climate defaults inferred from vanilla biome families.
 * These are intentionally a bridge until the project's TFC climate/terrain data
 * can replace the broad family mapping.
 */
export function getBiomeClimateProfile(biomeId) {
  const id = String(biomeId ?? "").toLowerCase().replace(/^minecraft:/, "");
  // Custom TFC replacement biomes use their representative vanilla target
  // family for the current regional-climate approximation. Bedrock's biome
  // temperature field is a normalized climate parameter, not Celsius.
  const customBiomeClimateTargets = Object.freeze({
    "tfc:collisional_mountains": "stony_peaks",
    "tfc:old_mountains": "windswept_forest",
    "tfc:rolling_hills": "forest",
    "tfc:highlands": "meadow",
    "tfc:plateau": "savanna_plateau",
    "tfc:mountains": "stony_peaks",
    "tfc:glaciated_mountains": "frozen_peaks",
    "tfc:river": "river",
  });
  const customTarget = customBiomeClimateTargets[String(biomeId ?? "").toLowerCase()];
  if (customTarget) return getBiomeClimateProfile("minecraft:" + customTarget);
  if (/(desert|badlands)/.test(id)) return { meanAnnualTempC: 22, seasonalAmplitudeC: 16 };
  if (/(jungle|bamboo_jungle|mangrove_swamp)/.test(id)) return { meanAnnualTempC: 24, seasonalAmplitudeC: 8 };
  if (/(savanna)/.test(id)) return { meanAnnualTempC: 20, seasonalAmplitudeC: 13 };
  if (/(snowy|ice_spikes|frozen|grove)/.test(id)) return { meanAnnualTempC: -2, seasonalAmplitudeC: 18 };
  if (/(taiga|old_growth_pine|old_growth_spruce)/.test(id)) return { meanAnnualTempC: 3, seasonalAmplitudeC: 16 };
  if (/(swamp)/.test(id)) return { meanAnnualTempC: 16, seasonalAmplitudeC: 10 };
  if (/(mushroom_fields)/.test(id)) return { meanAnnualTempC: 15, seasonalAmplitudeC: 8 };
  if (/(windswept|stony_peaks|jagged_peaks|frozen_peaks)/.test(id)) return { meanAnnualTempC: 4, seasonalAmplitudeC: 17 };
  if (/(ocean|beach|shore)/.test(id)) return { meanAnnualTempC: 11, seasonalAmplitudeC: 9 };
  if (/(forest|birch|cherry_grove|flower_forest)/.test(id)) return { meanAnnualTempC: 10, seasonalAmplitudeC: 13 };
  return { meanAnnualTempC: 12, seasonalAmplitudeC: 14 };
}

/** Exact TFC 4.2.16 annual groundwater formula: min(base groundwater + annual rainfall, 500). */
export function calculateTfcAverageGroundwater(baseGroundwater, averageRainfall) {
  const base = finite(baseGroundwater, "baseGroundwater");
  const rainfall = finite(averageRainfall, "averageRainfall");
  return Math.min(base + rainfall, 500);
}

/** Exact TFC 4.2.16 average temperature adjustment above sea level. */
export function adjustTfcAverageTemperatureForElevation(y, averageSeaLevelTemperature, seaLevel = 63) {
  const height = finite(y, "y");
  const temperature = finite(averageSeaLevelTemperature, "averageSeaLevelTemperature");
  const level = finite(seaLevel, "seaLevel");
  if (height <= level) return temperature;
  const offset = clamp((height - level) * 0.16225, 0, 17.822);
  return temperature - offset;
}

/** Exact ClimatePlacement hemisphere sign handling for non-absolute rain variance. */
export function adjustTfcRainVarianceForHemisphere(rainVariance, isNorthernHemisphere, absolute = false) {
  const value = finite(rainVariance, "rainVariance");
  return absolute ? Math.abs(value) : value * (isNorthernHemisphere ? 1 : -1);
}

/** Mirrors ChunkData.modifyBaseGroundwaterPoint after terrain surface height is known. */
export function modifyTfcBaseGroundwaterForSurface(height, startingWater, seaLevel = 63) {
  const surface = finite(height, "height");
  const groundwater = finite(startingWater, "startingWater");
  const level = finite(seaLevel, "seaLevel");
  const lower = level + 10;
  const upper = level + 25;
  const factor = clamp(1 - (surface - lower) / (upper - lower), 0, 1);
  return groundwater * factor;
}

const TFC_MONTH_TEMPERATURE_MODIFIERS = Object.freeze([-1, -0.866, -0.5, 0, 0.5, 0.866, 1, 0.866, 0.5, 0, -0.5, -0.866]);

function tfcTriangle(amplitude, midpoint, frequency, value) {
  return midpoint + amplitude * (Math.abs(4 * frequency * value + 1 - 4 * Math.floor(frequency * value + 0.75)) - 1);
}

function clampMap(value, inMin, inMax, outMin, outMax) {
  const t = inMin === inMax ? (value >= inMax ? 1 : 0) : clamp((value - inMin) / (inMax - inMin), 0, 1);
  return outMin + (outMax - outMin) * t;
}

/** TFC 1.21.x month temperature modifier, linearly interpolated over its 12 eight-day months. */
export function getTfcMonthTemperatureModifier(dayOfYear) {
  const day = finite(dayOfYear, "dayOfYear");
  const normalized = ((day % 96) + 96) % 96;
  const month = Math.floor(normalized / 8);
  const fraction = (normalized % 8) / 8;
  const current = TFC_MONTH_TEMPERATURE_MODIFIERS[month];
  const next = TFC_MONTH_TEMPERATURE_MODIFIERS[(month + 1) % 12];
  return current + (next - current) * fraction;
}

/** TFC's repeating hemispherical latitude model. temperatureScale=0 means no seasonal latitude gradient. */
export function getTfcLatitudeRadians(z, temperatureScale = 20000) {
  const coordinate = finite(z, "z");
  const scale = finite(temperatureScale, "temperatureScale");
  if (scale < 0) throw new RangeError("temperatureScale must be >= 0");
  if (scale === 0) return 0;
  return tfcTriangle(-Math.PI / 2, 0, 1 / (4 * scale), coordinate - scale / 2);
}

export function isTfcNorthernHemisphere(z, temperatureScale = 20000) {
  const coordinate = finite(z, "z");
  const scale = finite(temperatureScale, "temperatureScale");
  if (scale < 0) throw new RangeError("temperatureScale must be >= 0");
  if (scale === 0) return true;
  const adjusted = Math.trunc(coordinate - scale / 2);
  const poleToPole = Math.trunc(scale * 2);
  const period = poleToPole * 2;
  const normalized = ((adjusted % period) + period) % period;
  return normalized > poleToPole;
}

/** TFC 1.21.x seasonal temperature offset before altitude/depth attenuation. */
export function calculateTfcMonthlyTemperatureC(z, dayOfYear, temperatureScale = 20000) {
  const scale = finite(temperatureScale, "temperatureScale");
  if (scale < 0) throw new RangeError("temperatureScale must be >= 0");
  if (scale === 0) return 0;
  const monthModifier = getTfcMonthTemperatureModifier(dayOfYear);
  const latitudeWave = tfcTriangle(-18, 0, 1 / (4 * scale), finite(z, "z") - scale / 2);
  return monthModifier * latitudeWave;
}

function getTfcSolarZenith(z, temperatureScale, fractionOfYear, fractionOfDay) {
  const latitude = getTfcLatitudeRadians(z, temperatureScale);
  const declination = 23.44 * Math.PI / 180 * Math.sin(2 * Math.PI * (284 / 365 + fractionOfYear));
  const hourAngle = 2 * Math.PI * (0.5 - fractionOfDay);
  const cosine = Math.sin(latitude) * Math.sin(declination) + Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle);
  return Math.acos(clamp(cosine, -1, 1));
}

/** TFC SolarCalculator mapping of local solar position to the 0..24000 clock. */
export function calculateTfcSunBasedDayTime(z, temperatureScale, fractionOfYear, fractionOfDay) {
  const year = finite(fractionOfYear, "fractionOfYear");
  const day = finite(fractionOfDay, "fractionOfDay");
  if (year < 0 || year > 1 || day < 0 || day > 1) throw new RangeError("year/day fractions must be within 0..1");
  const zenith = getTfcSolarZenith(z, temperatureScale, year, day);
  const halfPi = Math.PI / 2;
  if (day < 0.5) {
    if (zenith > halfPi) {
      const minimum = getTfcSolarZenith(z, temperatureScale, year, 0);
      return Math.trunc(clampMap(zenith, minimum, halfPi, 18000, 24000));
    }
    const maximum = getTfcSolarZenith(z, temperatureScale, year, 0.5);
    return Math.trunc(clampMap(zenith, halfPi, maximum, 0, 6000));
  }
  if (zenith < halfPi) {
    const maximum = getTfcSolarZenith(z, temperatureScale, year, 0.5);
    return Math.trunc(clampMap(zenith, maximum, halfPi, 6000, 12000));
  }
  const minimum = getTfcSolarZenith(z, temperatureScale, year, 1);
  return Math.trunc(clampMap(zenith, halfPi, minimum, 12000, 18000));
}

/** TFC's daily temperature variation; randomA/B are caller-supplied uniform values in [0,1). */
export function calculateTfcDailyTemperatureOffset({ z, temperatureScale = 20000, fractionOfYear, fractionOfDay, randomA = 0.5, randomB = 0.5 }) {
  const a = finite(randomA, "randomA"), b = finite(randomB, "randomB");
  if (a < 0 || a >= 1 || b < 0 || b >= 1) throw new RangeError("randomA/randomB must be in [0,1)");
  const solarTime = calculateTfcSunBasedDayTime(z, temperatureScale, fractionOfYear, fractionOfDay) / 24000;
  const hourModifier = solarTime < 0.5 ? clampMap(solarTime, 0, 0.5, -1, 1) : clampMap(solarTime, 0.5, 1, 1, -1);
  return ((a - b) + 0.3 * hourModifier) * 3;
}

/** Full TFC 1.21.x temperature adjustment for above-ground, shallow underground and deep underground positions. */
export function calculateTfcTemperatureAtPosition({ averageSeaLevelTemperatureC, y, z, dayOfYear, fractionOfDay, randomA = 0.5, randomB = 0.5, temperatureScale = 20000, seaLevel = 63, depthLevel = -64, lavaLevelTemperature = 15 }) {
  const average = finite(averageSeaLevelTemperatureC, "averageSeaLevelTemperatureC");
  const height = finite(y, "y"), level = finite(seaLevel, "seaLevel"), depth = finite(depthLevel, "depthLevel");
  if (level <= 0 || depth >= 0) throw new RangeError("seaLevel must be > 0 and depthLevel must be < 0");
  const normalizedDay = ((finite(dayOfYear, "dayOfYear") % 96) + 96) % 96;
  const fractionOfYear = normalizedDay / 96;
  const month = calculateTfcMonthlyTemperatureC(z, normalizedDay, temperatureScale);
  const daily = calculateTfcDailyTemperatureOffset({ z, temperatureScale, fractionOfYear, fractionOfDay, randomA, randomB });
  if (height > level) return adjustTfcAverageTemperatureForElevation(height, average, level) + month + daily;
  if (height > 0) {
    const monthInfluence = clamp(height / level, 0, 1);
    const dailyInfluence = clamp(monthInfluence * 3 - 2, 0, 1);
    return average + month * monthInfluence + daily * dailyInfluence;
  }
  const depthInfluence = clamp((height - depth) / (0 - depth), 0, 1);
  return lavaLevelTemperature + (average - lavaLevelTemperature) * depthInfluence;
}

/** Exact TFC 1.21.x seasonal rainfall triangle. rainVariance is expected to be hemisphere-adjusted by the caller. */
export function calculateTfcInstantRainfall(averageRainfall, rainVariance, fractionOfYear) {
  const average = finite(averageRainfall, "averageRainfall");
  const variance = finite(rainVariance, "rainVariance");
  const year = finite(fractionOfYear, "fractionOfYear");
  return tfcTriangle(variance * average, average, 1, year + 0.75);
}


/**
 * Seasonal rainfall factor for the 96-day TFC year.
 * rainVariance is a normalized regional amplitude in [-1, 1]; the hemisphere
 * reverses the wet/dry phase. A factor of 1 means annual-average rainfall.
 */
export function calculateTfcSeasonalRainfallFactor(rainVariance, fractionOfYear, isNorthernHemisphere) {
  const variance = finite(rainVariance, "rainVariance");
  const year = finite(fractionOfYear, "fractionOfYear");
  if (variance < -1 || variance > 1) throw new RangeError("rainVariance must be within -1..1");
  if (year < 0 || year > 1) throw new RangeError("fractionOfYear must be within 0..1");
  if (typeof isNorthernHemisphere !== "boolean") throw new TypeError("isNorthernHemisphere must be boolean");
  const adjustedVariance = adjustTfcRainVarianceForHemisphere(variance, isNorthernHemisphere);
  return Math.max(0, calculateTfcInstantRainfall(1, adjustedVariance, year));
}

/**
 * Average seasonal rainfall over an elapsed interval, sampling each day at its
 * midpoint. A complete or longer 96-day cycle averages to 1 and avoids
 * applying only the current season retroactively to long offline intervals.
 */
export function calculateTfcAverageSeasonalRainfallFactor(rainVariance, startDay, elapsedDays, isNorthernHemisphere) {
  const start = finite(startDay, "startDay");
  const duration = finite(elapsedDays, "elapsedDays");
  calculateTfcSeasonalRainfallFactor(rainVariance, 0, isNorthernHemisphere);
  if (duration < 0) throw new RangeError("elapsedDays must be >= 0");
  if (duration === 0) {
    const fraction = (((start % 96) + 96) % 96) / 96;
    return calculateTfcSeasonalRainfallFactor(rainVariance, fraction, isNorthernHemisphere);
  }
  // Every complete 96-day year averages to 1, but an elapsed interval can
  // contain additional partial days. Preserve that remainder instead of
  // treating every interval longer than one year as an exact whole-year mean.
  const completeYears = Math.floor(duration / 96);
  const remainder = duration - completeYears * 96;
  if (remainder === 0) return 1;
  const samples = Math.min(96, Math.max(1, Math.ceil(remainder)));
  const step = remainder / samples;
  let total = 0;
  for (let index = 0; index < samples; index++) {
    const day = start + completeYears * 96 + (index + 0.5) * step;
    const fraction = (((day % 96) + 96) % 96) / 96;
    total += calculateTfcSeasonalRainfallFactor(rainVariance, fraction, isNorthernHemisphere);
  }
  const remainderAverage = total / samples;
  return (completeYears * 96 + remainder * remainderAverage) / duration;
}

/** TFC instant groundwater: base groundwater plus seasonal rainfall, clamped to 0..1000. */
export function calculateTfcInstantGroundwater(baseGroundwater, averageRainfall, rainVariance, fractionOfYear) {
  const total = finite(baseGroundwater, "baseGroundwater") + calculateTfcInstantRainfall(averageRainfall, rainVariance, fractionOfYear);
  return clamp(total, 0, 1000);
}


function climateHash32(value) {
  let x = value | 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

/** Deterministic Bedrock-side daily random pair; not Java Xoroshiro-compatible. */
export function sampleTfcDailyTemperatureRandoms(day, z, seed = 0) {
  const dayValue = Math.trunc(finite(day, "day"));
  const zValue = Math.trunc(finite(z, "z"));
  const seedValue = Math.trunc(finite(seed, "seed"));
  const base = (Math.imul(dayValue, 374761393) ^ Math.imul(zValue, 668265263) ^ Math.imul(seedValue, 1442695041)) >>> 0;
  return {
    randomA: (climateHash32(base ^ 0x9e3779b9) + 0.5) / 4294967296,
    randomB: (climateHash32(base ^ 0x85ebca6b) + 0.5) / 4294967296,
  };
}

function climateNoiseHash2D(x, z, seed) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(seed | 0, 1442695041);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function climateValueNoise2D(x, z, seed) {
  const x0 = Math.floor(x), z0 = Math.floor(z);
  const tx0 = x - x0, tz0 = z - z0;
  const tx = tx0 * tx0 * (3 - 2 * tx0), tz = tz0 * tz0 * (3 - 2 * tz0);
  const a = climateNoiseHash2D(x0, z0, seed), b = climateNoiseHash2D(x0 + 1, z0, seed);
  const c = climateNoiseHash2D(x0, z0 + 1, seed), d = climateNoiseHash2D(x0 + 1, z0 + 1, seed);
  const north = a + (b - a) * tx, south = c + (d - c) * tx;
  return north + (south - north) * tz;
}

function climateFractalNoise2D(x, z, frequency, seed, octaves = 1) {
  let total = 0, weight = 1, weightTotal = 0;
  for (let octave = 0; octave < octaves; octave++) {
    const noise = climateValueNoise2D(x * frequency * (2 ** octave), z * frequency * (2 ** octave), seed + octave * 1013) * 2 - 1;
    total += noise * weight; weightTotal += weight; weight *= 0.5;
  }
  return weightTotal > 0 ? total / weightTotal : 0;
}

function scaleFromSignedNoise(noise, min, max) { return min + (noise + 1) * 0.5 * (max - min); }

/**
 * TFC RegionGenerator climate fields adapted to Bedrock coordinates.
 * Large-scale triangular gradients and AnnotateClimate coastal rules mirror TFC 1.21.x.
 * OpenSimplex2S is approximated with seeded smooth value-noise FBm until a compatible implementation is added.
 * Distances are supplied in TFC grid units (128 blocks per grid unit).
 */
export function sampleTfcRegionalClimate({ x, z, seed = 0, temperatureScale = 20000, temperatureConstant = 0, rainfallScale = 20000, rainfallConstant = 0, isLand = true, distanceToEdge = 0, distanceToOcean = 0, distanceToWestCoast = 0, noiseEnabled = true }) {
  const worldX = finite(x, "x"), worldZ = finite(z, "z");
  const worldSeed = Math.trunc(finite(seed, "seed"));
  const tempScale = finite(temperatureScale, "temperatureScale"), rainScale = finite(rainfallScale, "rainfallScale");
  const tempConstant = finite(temperatureConstant, "temperatureConstant"), rainConstant = finite(rainfallConstant, "rainfallConstant");
  const edge = finite(distanceToEdge, "distanceToEdge"), ocean = finite(distanceToOcean, "distanceToOcean"), west = finite(distanceToWestCoast, "distanceToWestCoast");
  if (tempScale < 0 || rainScale < 0) throw new RangeError("climate scales must be >= 0");
  const gridX = worldX / 128, gridZ = worldZ / 128;
  const tempBase = tempScale === 0 ? tempConstant : tfcTriangle(1, 0, 128 / (2 * tempScale), gridZ);
  const rainBase = rainScale === 0 ? rainConstant : tfcTriangle(1, 0, 128 / (2 * rainScale), gridX);
  const tempNoise = noiseEnabled ? climateFractalNoise2D(gridX, gridZ, 0.075, worldSeed + 101, 2) : 0;
  const rainNoise = noiseEnabled ? climateFractalNoise2D(gridX, gridZ, 0.075, worldSeed + 211, 2) : 0;
  const oceanNoise = noiseEnabled ? climateFractalNoise2D(gridX, gridZ, 0.02, worldSeed + 307, 1) : 0;
  const varianceNoise = noiseEnabled ? climateFractalNoise2D(gridX, gridZ, 0.05, worldSeed + 401, 2) : 0;
  let temperatureC = scaleFromSignedNoise(tempBase, -20, 30) + tempNoise * 3;
  let averageRainfall = scaleFromSignedNoise(rainBase, 0, 500) + scaleFromSignedNoise(rainNoise, -80, 40);
  let rainfallVariance = clampMap(west + scaleFromSignedNoise(varianceNoise, 0, 20), 0, 80, -1, 1);
  const bias = isLand ? Math.min(clampMap(edge, 2, 6, 0, 1), clampMap(ocean, 2, 6, 0, 1)) : 0;
  const targetTemperature = 5 + (temperatureC - 5) * bias;
  const maximumRainfall = Math.min(averageRainfall + 350, 500);
  const targetRainfall = maximumRainfall + (averageRainfall - maximumRainfall) * bias;
  const oldTemperature = temperatureC;
  const temperatureDelta = clampMap(oceanNoise, -0.8, 0.9, -0.07, 0.23);
  temperatureC = oldTemperature + (targetTemperature - oldTemperature) * temperatureDelta;
  const rainfallDelta = clampMap(temperatureC - oldTemperature, -2, 2, 0, 0.25);
  averageRainfall = clamp(averageRainfall + (targetRainfall - averageRainfall) * rainfallDelta, 0, 500);
  const edgeVarianceScale = clampMap(edge, 0, 12, 1, 0);
  rainfallVariance = clamp(rainfallVariance * (1 - edgeVarianceScale), -1, 1);
  return { temperatureC, averageRainfall, rainfallVariance, oceanicInfluence: oceanNoise, coastalBias: bias, noiseModel: "bedrock_value_noise_approximation" };
}
