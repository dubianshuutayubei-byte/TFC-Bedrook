# Seasonal rainfall runtime gap — 2026-12-20

## Official TFC 1.21.x behavior

The official Field Guide describes rainfall as a regional climate value driven mainly by longitude (X), distance from the coast, and local seasonal climate. The wet/dry seasonal pattern varies by region: western coasts can have dry summers, eastern continental coasts can have strong summer monsoons, and continental interiors/oceanic islands tend to have lower variance.

Official 1.21.x source `AnnotateClimate.java` calculates rainfall variance from distance to the west coast plus a regional noise term, clamps it to [-1, 1], and reduces it near region-cell edges. It also adjusts annual rainfall using inland/coastal influence and local noise.

The official Field Guide says annual rainfall is 0–500 mm and instantaneous rainfall can reach 1000 mm in strongly seasonal climates. The seasonal curve and hemisphere inversion are already represented in this project's pure climate-service functions.

## Current Bedrock implementation

Already implemented:
- `sampleTfcRegionalClimate` approximates the official spatial climate model using X/Z, seed, noise, distance-to-ocean, distance-to-west-coast, land state, and region-edge distance.
- `calculateTfcSeasonalRainfallFactor` and `calculateTfcAverageSeasonalRainfallFactor` implement the 96-day seasonal rainfall curve and hemisphere inversion.
- `soilTick` applies the seasonal rainfall factor when updating soil hydration.
- Soil state can store `annualRainfallMm` and `rainfallVariance`; `applyRegionalClimateToSoil` accepts both.

Not yet connected:
- Runtime soil initialization does not obtain authoritative region-cell distance, distance-to-ocean, distance-to-west-coast, or land/edge metadata.
- `readSoil` currently falls back to a biome-family rainfall multiplier, while new soil state defaults `rainfallVariance` to zero.
- Fruit-plant climate falls back to a biome-family annual rainfall estimate until persistent soil hydration is available.
- The terrain/world-region generation layer is deferred, so there is no trustworthy source for coast and region-cell metadata yet.

## Why this is not patched with guessed values

A custom TFC biome ID describes landform/ecological category, not the regional climate. The official TFC documentation explicitly separates biome choice from temperature and rainfall. Assigning one fixed seasonal rainfall variance to each biome would therefore be structurally incorrect: two locations in the same biome can have different annual rainfall and opposite wet/dry seasonal phases depending on longitude, coast, and hemisphere.

The existing vanilla-family rainfall fallback remains an approximation for startup compatibility only. It must not be presented as official TFC-equivalent regional climate.

## Next implementation dependency

When the deferred world-region/terrain layer is implemented, it must expose a stable regional climate sample at a world position:
- annual average temperature
- annual average rainfall (0–500 mm)
- rainfall variance (-1..1)
- hemisphere / seasonal phase
- region-cell edge distance
- distance to ocean and west coast, or the final derived climate values

Then runtime should call `sampleTfcRegionalClimate` once per region/cache key and pass the resulting climate to `applyRegionalClimateToSoil`. Do not sample expensive noise independently on every soil tick. Fruit trees, bushes, crops, and natural plant placement should read the same regional climate source.

## Validation

The next test layer should verify:
1. same annual rainfall with variance -1, 0, +1 produces the expected dry/wet seasonal curves;
2. southern hemisphere phase is inverted;
3. a complete 96-day cycle averages to 1;
4. climate samples are deterministic for fixed seed and coordinates;
5. region/edge/coast metadata changes climate only through documented inputs;
6. runtime uses cached regional climate rather than biome-family fallback once a sample exists.
