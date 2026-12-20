# Wild fruit species climate habitat filters — 2026-12-20

## Change

The four spreading berry rules and eight fruit-tree sapling rules no longer use the broad `tfc_wild_fruit` tag. Each now uses a species-specific tag:

- `tfc_wild_blackberry`
- `tfc_wild_raspberry`
- `tfc_wild_blueberry`
- `tfc_wild_elderberry`
- `tfc_wild_cherry`
- `tfc_wild_green_apple`
- `tfc_wild_lemon`
- `tfc_wild_olive`
- `tfc_wild_orange`
- `tfc_wild_peach`
- `tfc_wild_plum`
- `tfc_wild_red_apple`

Biome membership is generated from the official TFC 1.21.x placed-feature temperature ranges and the project's representative annual-mean temperature values. The `mountains` biome uses the same 4°C stony-peaks fallback as the runtime climate map.

## Important limits

This is a narrower approximation, not a complete port of Java worldgen placement. It filters by representative annual-mean temperature only. It does not reproduce local temperature, season, groundwater level, forest density, or elevation-dependent worldgen checks. In particular, TFC groundwater bounds are not equivalent to Bedrock rainfall/downfall.

The six stationary berry rules still use the common `tfc_wild_fruit` tag because their audited Java placed-feature definitions do not specify the same temperature-range gate. Banana and cranberry keep their separate warm and river habitat tags.

## Automated validation

`tests/wild-fruit-temperature-habitat.test.mjs` verifies:
- every species tag appears on exactly the custom biomes whose representative temperature lies inside that species' TFC placed-feature range;
- each matching feature rule references its species tag;
- the common vegetation tag remains present for other wild fruit rules.

This is static JSON and test validation only. It does not prove natural placement in Bedrock 26.60; new-chunk testing on iPad/Switch remains outstanding.
