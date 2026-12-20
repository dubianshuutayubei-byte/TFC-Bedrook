# Regional habitat constraints for spreading berries and fruit trees — 2026-12-20

## Source audit

Fetched the individual official TFC 1.21.x placed-feature JSON files for four spreading bushes, eight fruit trees, and banana. Their exact regional temperature, groundwater, forest bounds, and rarity-filter chance are recorded in `wild-plant-worldgen-reference.json`.

- Spreading bushes use temperature, groundwater, and forest ranges; forest bounds are 0–2 and rarity chance is 22.
- Fruit trees use temperature and groundwater ranges plus a maximum forest score of 3; no minimum forest bound is specified in their source profiles. Their rarity chance is 50.
- Banana uses temperature 11–40°C, groundwater 280–500, maximum forest score 3, and rarity chance 50.

The missing minimum forest bound for trees is intentionally preserved as absent, not converted to zero.

## Implementation

Added `plant-worldgen-habitat-service.mjs`, a pure regional evaluator with three outcomes:
- suitable: every defined constraint has a known in-range input.
- unsuitable: at least one known input violates a defined bound.
- unknown: a required environmental input or valid profile bound is unavailable.

Only defined bounds are applied. Missing temperature, groundwater, or forest data never becomes an implicit pass. No biome-family rainfall, current soil hydration, or nearby-water scan is substituted for TFC groundwater.

## Integration boundary

This service is not connected to Feature Rules or runtime placement. Bedrock Feature Rules cannot call this JavaScript evaluator, and the current Bedrock region prototype is not a chunk-generation hook. The data remains reference-only until a stable world-region source provides annual temperature, average groundwater, and forest density.

Cranberry is excluded because its official placed feature is based on ocean-floor height, water block presence, and a fluid-aware survival predicate, not these three regional climate bounds.

## Validation

Tests cover all 13 profiles, inclusive boundaries, just-outside rejection, absent minimum forest bounds, missing samples, and malformed/reversed profile ranges. These are pure-service tests, not in-game generation tests.


## Explicit ForestType bridge

`evaluatePlantWorldgenHabitatFromForestType` accepts an explicit official TFC `ForestType` ID and derives its numeric density from the pinned reference service. It ignores a separately supplied `forestDensity` so a contradictory pair cannot silently pass. Unknown or vanilla biome IDs do not receive an inferred density and remain unknown. This is a deterministic source-data bridge only; it does not create Bedrock chunk ForestType data or integrate with natural world generation.
