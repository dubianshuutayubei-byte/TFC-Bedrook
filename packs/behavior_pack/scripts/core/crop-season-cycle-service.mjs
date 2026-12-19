/**
 * Deterministic seasonal crop calendar helpers.
 *
 * The caller supplies the world's season and crop profile; this module does
 * not read Bedrock APIs and is safe to test independently.
 */
const SEASONS = Object.freeze(["early_spring", "mid_spring", "late_spring", "early_summer", "mid_summer", "late_summer", "early_autumn", "mid_autumn", "late_autumn", "early_winter", "mid_winter", "late_winter"]);
const SEASON_INDEX = new Map(SEASONS.map((season, index) => [season, index]));

function isSeason(value) {
  return typeof value === "string" && SEASON_INDEX.has(value);
}

function normalizeSeasonList(value) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter(isSeason))];
}

/**
 * Return whether a crop may be planted in the given season.
 * Missing/empty plantingSeasons means unrestricted planting, preserving
 * compatibility with older crop profiles.
 */
export function canPlantInSeason(profile, season) {
  if (!profile || typeof profile !== "object" || !isSeason(season)) return false;
  const allowed = normalizeSeasonList(profile.plantingSeasons);
  return allowed.length === 0 || allowed.includes(season);
}

/**
 * Evaluate seasonal suitability without mutating the profile.
 * A crop with no configured harvestSeasons is harvestable year-round.
 */
export function evaluateCropSeason(profile, season) {
  if (!profile || typeof profile !== "object" || !isSeason(season)) {
    return Object.freeze({ valid: false, canPlant: false, canGrow: false, canHarvest: false, reason: "invalid_season" });
  }

  const planting = normalizeSeasonList(profile.plantingSeasons);
  const growing = normalizeSeasonList(profile.growingSeasons);
  const harvest = normalizeSeasonList(profile.harvestSeasons);
  const canPlant = planting.length === 0 || planting.includes(season);
  const canGrow = growing.length === 0 || growing.includes(season);
  const canHarvest = harvest.length === 0 || harvest.includes(season);

  return Object.freeze({
    valid: true,
    canPlant,
    canGrow,
    canHarvest,
    reason: !canPlant ? "out_of_planting_season" : !canGrow ? "dormant_season" : !canHarvest ? "not_harvest_season" : "in_season"
  });
}

/**
 * Advance a season index by a signed integer number of season steps.
 * Invalid inputs return null rather than silently wrapping.
 */
export function advanceSeason(season, steps = 1) {
  if (!isSeason(season) || !Number.isInteger(steps)) return null;
  const current = SEASON_INDEX.get(season);
  const next = ((current + steps) % SEASONS.length + SEASONS.length) % SEASONS.length;
  return SEASONS[next];
}

/**
 * Map TFC's 12 eight-day calendar months to the crop season slots.
 * Months 1-2 are winter, 3-5 spring, 6-8 summer, 9-11 autumn,
 * and month 12 is the final winter segment.
 */
const TFC_MONTH_TO_CROP_SEASON = Object.freeze([
  "early_winter", "mid_winter",
  "early_spring", "mid_spring", "late_spring",
  "early_summer", "mid_summer", "late_summer",
  "early_autumn", "mid_autumn", "late_autumn",
  "late_winter"
]);

export function getCropSeasonFromMonthIndex(monthIndex) {
  if (!Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex >= TFC_MONTH_TO_CROP_SEASON.length) return null;
  return TFC_MONTH_TO_CROP_SEASON[monthIndex];
}

/** TFC wild crops are mature only from June through October (month indices 5-9). */
export function isWildCropMatureInMonthIndex(monthIndex) {
  return Number.isInteger(monthIndex) && monthIndex >= 5 && monthIndex <= 9;
}

export function getSeasonOrder() {
  return [...SEASONS];
}


/**
 * Count only the hours that fall inside a crop profile's growing seasons.
 * Bedrock absolute game ticks use 24,000 ticks per day; TFC months are
 * eight days long and the calendar repeats every 96 days.
 */
export function calculateCropSeasonalGrowthHours(profile, previousGameTick, currentGameTick) {
  const previous = Number(previousGameTick);
  const current = Number(currentGameTick);
  if (!Number.isFinite(previous) || !Number.isFinite(current) || current <= previous) return 0;
  const growing = normalizeSeasonList(profile?.growingSeasons);
  if (growing.length === 0) return (current - previous) / 1000;
  const growingSet = new Set(growing);
  const ticksPerMonth = 8 * 24000;
  let cursor = Math.max(0, previous);
  const end = Math.max(cursor, current);
  let eligibleTicks = 0;
  while (cursor < end) {
    const monthNumber = Math.floor(cursor / ticksPerMonth);
    const monthIndex = ((monthNumber % 12) + 12) % 12;
    const segmentEnd = Math.min(end, (monthNumber + 1) * ticksPerMonth);
    const season = getCropSeasonFromMonthIndex(monthIndex);
    if (season && growingSet.has(season)) eligibleTicks += segmentEnd - cursor;
    cursor = segmentEnd;
  }
  return eligibleTicks / 1000;
}
