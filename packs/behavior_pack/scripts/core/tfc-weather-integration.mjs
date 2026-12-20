import { integrateWeatherRainfall } from "./weather-history-service.mjs";
import { calculateTfcAverageSeasonalRainfallFactor } from "./climate-service.mjs";

/**
 * Integrate known weather segments with the TFC 96-day seasonal rainfall curve.
 * Bedrock game ticks use 24,000 ticks per day and 1,000 ticks per in-game hour.
 */
export function integrateTfcWeatherRainfall(ledger, dimension, startTick, endTick, {
  rainVariance = 0,
  isNorthernHemisphere = true,
  regionalMultiplier = 1,
  rainfallScalePerHour = 0.8,
} = {}) {
  if (typeof rainVariance !== "number" || !Number.isFinite(rainVariance)) {
    throw new TypeError("rainVariance must be finite");
  }
  return integrateWeatherRainfall(ledger, dimension, startTick, endTick, {
    rainfallScalePerHour,
    regionalMultiplier,
    seasonalAverageFactor: (segmentStartTick, segmentEndTick) =>
      calculateTfcAverageSeasonalRainfallFactor(
        rainVariance,
        segmentStartTick / 24000,
        (segmentEndTick - segmentStartTick) / 24000,
        isNorthernHemisphere,
      ),
  });
}
