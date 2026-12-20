# Wild fruit climate suitability audit — 2026-12-20

## Scope

This audit evaluates the 20 TFC 1.21.x fruit and berry plant climate ranges against the eight custom Bedrock TFC biome fallbacks currently used by runtime climate checks.

It evaluates the **climate gate only**. It does not claim that every listed plant will naturally spawn in every biome: feature-rule tags, water habitat, replaceable ground, survival rules, elevation, local saved soil hydration, and seasonal lifecycle remain separate gates.

## Method

- Baseline matrix temperature: representative annual mean from `getBiomeClimateProfile` at sea level (Y=63). This is a comparison baseline, not the full live runtime temperature.
- Rainfall: `getBiomeAverageRainfallMm` fallback estimate, converted to the runtime climate hydration value by `round(rainfallMm / 10)`, clamped to 0..60.
- Suitability: official TFC 1.21.x min/max temperature and hydration bounds in `fruit-plant-climate-profiles.mjs`.
- Live fruit-plant runtime uses `calculateTfcTemperatureAtPosition`, which adds TFC-style latitude/month and daily temperature offsets plus elevation/depth handling. The baseline matrix deliberately does not sample those varying inputs.
- A saved soil hydration value overrides the rainfall fallback in live gameplay, so actual in-world results can differ.
- Both temperature and rainfall are Bedrock-side representative approximations, not a direct conversion of the TFC worldgen groundwater/temperature fields.

## Matrix

| Custom biome | Mean temp °C | Rainfall estimate mm | Hydration | Climate-suitable plants |
|---|---:|---:|---:|---:|
| Collisional Mountains | 4 | 250 | 25 | 16/20 |
| Old Mountains | 4 | 300 | 30 | 16/20 |
| Rolling Hills | 10 | 300 | 30 | 14/20 |
| Highlands | 12 | 250 | 25 | 11/20 |
| Plateau | 20 | 175 | 18 | 1/20 |
| Mountains | 4 | 250 | 25 | 16/20 |
| Glaciated Mountains | -2 | 225 | 23 | 14/20 |
| River | 12 | 275 | 28 | 12/20 |

## Findings

- The Plateau is the strongest climate bottleneck: only 1 plant passes the annual-mean fallback climate gate. This follows its warm but comparatively dry rainfall estimate; it is not a feature-rule count. The test baseline was corrected after the seasonal-runtime change exposed the earlier expected count of 4 as stale.
- Cold mountain regions admit many cold-tolerant plants under the current broad annual-mean approximation. This does not model seasonal extremes or altitude-specific spawn placement.
- Rolling Hills has a broader mix than Plateau, while Highlands and River sit in the middle.
- Banana and cranberry still have separate custom habitat tags: warm fruit habitat is assigned to Plateau and river fruit habitat to River. Climate suitability alone does not bypass those habitat filters.
- The current annual-mean baseline does not account for the 96-day seasonal temperature curve. A plant may pass this annual-mean matrix but fail at a particular in-game time/season or altitude.

## Follow-up

1. Extend the matrix with deterministic latitude, season, time-of-day, and elevation samples before adjusting any species ranges.
2. Compare representative Bedrock rainfall estimates with TFC source biome climate data when the terrain/climate generation model is implemented.
3. Validate actual natural generation and survival in Bedrock 26.60 on device; CI cannot prove in-game placement behavior.
