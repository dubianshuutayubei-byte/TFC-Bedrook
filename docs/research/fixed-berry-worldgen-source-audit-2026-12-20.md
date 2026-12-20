# Fixed berry world-generation source audit (2026-12-20)

## Official source findings

The six stationary/fixed berry patch features share a common configured-feature pattern in TFC 1.21.x:

- `minecraft:random_patch`
- 4 placement tries
- horizontal spread 4
- vertical spread 1
- a survival-checked berry plant as the inner feature

Their placed-feature rules use a climate filter, in-square placement, and rarity chance 30. The climate filter includes species-specific temperature and groundwater bands and a forest-density interval of 2 through 4.

| Species | Temperature °C | Groundwater | Forest |
|---|---:|---:|---:|
| Strawberry | -1.6 to 17.6 | 140–400 | 2–4 |
| Snowberry | -10.6 to 5.0 | 200–500 | 2–4 |
| Bunchberry | -14.2 to 1.4 | 280–500 | 2–4 |
| Gooseberry | -7.0 to 12.2 | 200–500 | 2–4 |
| Cloudberry | -14.2 to 6.8 | 80–320 | 2–4 |
| Wintergreen berry | -8.8 to 6.8 | 100–370 | 2–4 |

The full structured reference is stored at `packs/behavior_pack/data/wild-fixed-berry-worldgen-reference.json`.

## Bedrock mapping status

The Bedrock pack currently uses one broad forest-candidate biome tag for all six species. It does not yet enforce the official per-species groundwater or forest-density limits. Bedrock's biome downfall and the project's estimated annual rainfall are not equivalent to TFC groundwater. Therefore, this audit deliberately does not convert groundwater values into rainfall thresholds or silently change feature rules.

Current Bedrock scatter denominators remain compatibility approximations:
- Strawberry: 1/8
- Other five: 1/16

These are not numerically equivalent to TFC's rarity chance 30 because the placement-pass model differs. The existing Bedrock single-block features also do not reproduce the official random-patch cluster of four tries.

## Next implementation requirements

1. Establish a defensible groundwater proxy from persisted soil-water data or a dedicated regional hydrology field, not biome downfall alone.
2. Establish a forest-density proxy that distinguishes sparse, normal, and dense forest.
3. Implement a bounded cluster placement model (four attempts within a compact horizontal/vertical offset) if Bedrock feature JSON can express it reliably; otherwise use a carefully bounded script-based placement path with chunk-safety checks.
4. Validate actual density in fresh Bedrock 26.60 worlds before tuning probabilities.

No runtime behavior was changed by this audit. It records official source values and prevents unsupported parity claims.
