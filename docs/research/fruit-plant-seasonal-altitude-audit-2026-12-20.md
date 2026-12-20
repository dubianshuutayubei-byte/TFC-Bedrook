# Fruit plant seasonal / latitude / altitude audit — 2026-12-20

## Scope

This audit adds a deterministic sampling test for all 20 fruit and berry plant climate profiles across the eight custom TFC biome climate fallbacks.

It is a climate-gate audit, not a prediction of natural feature counts or proof of in-game survival.

## Sampling grid

- Biomes: all eight custom Bedrock TFC biome IDs.
- Calendar: 12 monthly midpoints in the 96-day year (days 4, 12, 20, ... 92).
- Latitude proxy: Z coordinates 0, 5,000, 10,000 and 15,000 using the runtime's TFC latitude model.
- Elevation: Y=63, 100 and 150.
- Plants: all 20 entries in FRUIT_PLANT_CLIMATE_PROFILES.
- Total climate evaluations: 8 × 12 × 4 × 3 × 20 = 23,040.
- Time/random inputs: midday (fractionOfDay=0.5), randomA=randomB=0.5, matching the deterministic inputs currently passed by fruitPlantClimate.
- Temperature: calculateTfcTemperatureAtPosition, the same pure climate function used by fruit plant runtime.
- Hydration: regional annual-rainfall fallback converted to the runtime 0..60 scale.

## Important limitations

1. The custom biome mean temperatures and rainfall estimates remain representative vanilla-family approximations, not TFC worldgen regional climate samples.
2. The runtime currently supplies fixed midday and fixed random values to the temperature function. This audit mirrors that behavior; it does not simulate stochastic daily weather.
3. The custom-biome rainfall fallback has no per-biome seasonal rain-variance model yet. Hydration is held at the annual fallback value during this sampling pass.
4. Saved soil hydration overrides regional rainfall in live gameplay. This test does not simulate soil hydration history, rain, evaporation, nearby water, or local soil state.
5. Natural generation also depends on feature-rule biome tags, water habitat, ground replacement, block survivability, and placement conditions. A climate pass is necessary but not sufficient.
6. Bedrock 26.60 device testing is still required to validate actual feature placement and plant persistence.

## Test

tests/fruit-plant-seasonal-altitude-audit.test.mjs enumerates the full grid, checks that every generated temperature is finite, evaluates all 20 plant profiles at every sample, and asserts that all 23,040 combinations were visited.

The test intentionally does not modify species climate ranges. Range changes should only follow a reviewed suitability report and in-game validation.

## Next steps

- Derive a defensible seasonal rainfall variance mapping for the eight custom biomes from official TFC 1.21.x climate data.
- Audit fruit-tree sapling growth and bush spread against local climate at the target placement position.
- Add actual world-generation validation once the custom terrain/climate generation layer is implemented; terrain remains deferred until the other systems are complete.
