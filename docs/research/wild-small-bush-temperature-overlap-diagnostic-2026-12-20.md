# Small-bush regional temperature overlap diagnostic — 2026-12-20

## Purpose

The official TerraFirmaCraft 1.21.x Field Guide lists annual mean temperature and annual rainfall intervals for each small bush's **regional generation range**. This audit compares only the temperature interval with the current Bedrook forest-candidate biome family's representative mean temperature.

This is a diagnostic of the current compatibility mapping. It is not an exact TFC climate simulation and does not alter Feature Rules.

Official reference: https://terrafirmacraft.github.io/Field-Guide/en_us/the_world/wild_fruits.html

## Diagnostic results

The forest candidate set currently contains four custom biome profiles. Their representative mean temperatures come from `getBiomeClimateProfile` fallback mapping:

| Custom biome | Representative temperature | Current representative target |
|---|---:|---|
| old_mountains | 4°C | windswept_forest |
| rolling_hills | 10°C | forest |
| highlands | 12°C | meadow fallback |
| glaciated_mountains | -2°C | frozen_peaks |

Temperature-only overlap with the Field Guide regional intervals:

| Small bush | Official regional mean-temperature range | Candidate overlap |
|---|---:|---|
| Bunchberry | -14.2 to 1.4°C | glaciated_mountains |
| Gooseberry | -7 to 12.2°C | all four |
| Snowberry | -10.6 to 5°C | old_mountains, glaciated_mountains |
| Cloudberry | -14.2 to 6.8°C | old_mountains, glaciated_mountains |
| Strawberry | -1.6 to 17.6°C | old_mountains, rolling_hills, highlands |
| Wintergreen Berry | -8.8 to 6.8°C | old_mountains, glaciated_mountains |

## Important limitations

- The temperatures above are representative vanilla-biome-family fallbacks, not sampled TFC regional climate cells.
- The current soil model intentionally leaves `annualRainfallMm` as `null` until authoritative regional climate data is supplied.
- The Field Guide's rainfall intervals are therefore not evaluated here. A temperature overlap does not mean the species satisfies its complete regional generation climate.
- Forest tags are candidate filters based on the custom biome's replacement-target set; they do not measure local forest density.
- This table must not be used to narrow natural-generation rules yet. In particular, a missing temperature-only candidate can indicate a poor fallback mapping rather than a true absence from TFC habitat.

## Automated coverage

`tests/wild-small-bush-temperature-diagnostic.test.mjs` checks the diagnostic overlap table against the current climate fallback implementation, confirms the four forest-candidate profiles, and asserts that regional rainfall remains unknown by default.

No runtime generation behavior is changed. Before applying climate gates, Bedrook needs reliable regional annual temperature and rainfall data connected to world generation. New-chunk testing on Bedrock 26.60 is still required.
