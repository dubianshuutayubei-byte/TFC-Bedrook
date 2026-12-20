# Wild fruit worldgen versus growth climate audit — 2026-12-20

## Finding

TFC exposes two distinct climate concepts for wild fruit:

1. **Regional world-generation climate** determines where a wild plant may initially spawn.
2. **Plant growth/survival climate** determines whether the placed plant can remain suitable as local conditions change. This includes hydration limits for many species.

They must not be substituted for one another. Bedrock's species-specific biome tags currently approximate the first concept using representative annual-mean temperature only. The runtime `FRUIT_PLANT_CLIMATE_PROFILES` implements the second concept using temperature and hydration.

## Sample differences

| Species | Worldgen temperature interval | Growth/survival temperature interval |
|---|---:|---:|
| Blackberry | -5.2 to 19.4°C | -6.4 to 20.6°C |
| Blueberry | -8.8 to 8.6°C | -10 to 9.8°C |
| Lemon | 7.4 to 24.8°C | 6.2 to 26°C |
| Olive | 2 to 23°C | 0.8 to 24.2°C |
| Peach | -3.4 to 15.8°C | -4.6 to 17°C |

The wider growth intervals are not a reason to widen the world-generation biome tags. Likewise, hydration limits in growth profiles are not regional rainfall bounds.

## Implementation status

- Twelve spreading-berry and fruit-tree species use individual worldgen candidate tags.
- The tag membership audit checks each custom biome's representative annual mean against the TFC placed-feature temperature interval.
- Growth/survival checks remain in `fruit-plant-climate-profiles.mjs`.
- Regional annual rainfall remains unknown until authoritative worldgen climate samples are available; the soil state keeps `annualRainfallMm: null` by default.
- TFC groundwater bounds are not translated into Bedrock downfall or nearby-water checks.

## Automated checks

`tests/wild-fruit-worldgen-vs-growth-climate.test.mjs` verifies that all twelve temperature-gated species have valid growth profiles, that selected species retain distinct placement and growth intervals, and that hydration remains a growth-profile property.

This is a static source audit. It does not verify generated distribution in Bedrock 26.60. Exact regional climate, groundwater and forest density remain open parity gaps.
