# Small berry forest habitat filter audit — 2026-12-20

## Official TFC 1.21.x reference

The official Field Guide describes small bushes as low-growing fruit plants that spawn in forests. It separately lists each species' regional generation climate (annual temperature and rainfall) and growth climate (temperature and hydration). These are distinct constraints: a plant's survival range is not the same as its natural spawn-region range.

Source: https://terrafirmacraft.github.io/Field-Guide/en_us/the_world/wild_fruits.html
Relevant sections: Small Bushes, Bunchberry, Gooseberry, Snowberry, Cloudberry, Strawberry, Wintergreen Berry.

## Change in Bedrock

Added the biome tag `tfc_small_bush_forest_habitat` to four custom biome profiles whose Bedrock replacement-target sets include forest-like vanilla biomes:

- `old_mountains` — `windswept_forest`
- `rolling_hills` — `forest`, `birch_forest`, `taiga`
- `highlands` — `windswept_forest`
- `glaciated_mountains` — `grove`

The tag is emitted into the generated biome JSON by `tools/generate-biomes.mjs` from `packs/behavior_pack/data/biome-placement-profiles.json`.

All six fixed small-berry Feature Rules now require `tfc_small_bush_forest_habitat` rather than the broad `tfc_wild_fruit` tag. This removes river, bare peak, and other non-forest candidate biomes from their initial placement pool.

## Why the climate ranges are not used as Feature Rule filters yet

The Field Guide provides species-specific regional temperature and rainfall ranges, but the current Bedrock runtime's biome-family rainfall values are explicitly compatibility fallbacks. They are not authoritative TFC regional climate samples. TFC also states that biome identity does not itself determine temperature or rainfall.

Therefore this change applies only the forest-habitat candidate filter. It does not invent species-specific rainfall gates or claim that representative biome fallback values exactly reproduce TFC worldgen. Existing plant climate survival checks remain separate and may still reject unsuitable plants after placement.

## Automated checks

`tests/fixed-berry-generation-audit.test.mjs` now checks:

- all six fixed-berry block → single feature → scatter feature → rule references;
- support surfaces and replaceable blocks;
- bounded configured scatter rates;
- all six rules use the forest candidate tag;
- the forest candidate tag is present exactly on the four biome profiles whose target sets contain the declared forest-like targets.

These checks validate source data and reference consistency only. They do not prove that Bedrock 26.60 actually generates the berries in the intended places. New-chunk device testing remains required.

## Remaining work

1. Connect worldgen to a reliable regional annual temperature/rainfall sample before applying species-specific regional spawn ranges.
2. Add forest-density or local vegetation coverage sampling if Bedrock APIs can provide a safe, performant equivalent.
3. Verify actual placement in new chunks and tune the scatter rate from observed density.
