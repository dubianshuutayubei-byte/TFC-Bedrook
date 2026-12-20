# TFC forest density source audit — 2026-12-20

## Result

The official TerraFirmaCraft 1.21.x implementation does not calculate the plant-placement forest value by counting nearby tree blocks at the placement position. It reads the chunk's stored `ForestType` and uses that enum's integer density.

Primary source files:
- `src/main/java/net/dries007/tfc/world/chunkdata/ForestType.java`
- `src/main/java/net/dries007/tfc/world/placement/ClimatePlacement.java`
- `src/main/java/net/dries007/tfc/world/layer/ForestInitLayer.java`
- `src/main/java/net/dries007/tfc/world/layer/ForestRandomizeLayer.java`
- `src/main/java/net/dries007/tfc/world/layer/ForestRandomizeSmallLayer.java`
- `src/main/java/net/dries007/tfc/world/layer/ForestEdgeLayer.java`

Repository: https://github.com/TerraFirmaCraft/TerraFirmaCraft/tree/1.21.x

## Forest density levels

The enum defines these density values:

| Density | Representative ForestType values |
| ---: | --- |
| 0 | grassland, clearing, shrubland |
| 1 | savanna monoculture/diverse/alternate and savanna shrub variants |
| 2 | sparse, edge variants, dead monoculture/diverse |
| 3 | primary monoculture, secondary forest variants, dead alternate/bamboo |
| 4 | primary diverse/alternate, secondary dense/tall dense, dead alternate |

The enum contains several distinct types at the same density. Therefore density alone is not equivalent to a forest type filter.

## Placement predicate

`ClimatePlacement` checks, at the candidate block position:
- elevation min/max;
- temperature adjusted for elevation;
- average groundwater (or average rainfall when `ignore_rivers` is true);
- rain variance;
- `ForestType.getDensity()` against min/max forest;
- exact membership in `forest_types` when that list is non-empty.

An empty `forest_types` list means all forest types are accepted. The Java codec defaults min forest to 0 and max forest to 4.

## Bedrock implementation decision

Do not infer an exact TFC forest density from a vanilla biome identifier, a nearby-tree scan, or a coarse forest tag. Those inputs cannot reconstruct TFC's chunk-level forest layer and its neighborhood transformations.

The Bedrock habitat evaluator now supports the independent exact-name `forestTypes` / `forest_types` filter when a trustworthy forest type sample is supplied. Missing samples remain `unknown`; a known non-matching type is `unsuitable`. Existing species profiles do not invent forest type restrictions.

This is a data/evaluator parity improvement only. It is not connected to Bedrock's world-generation runtime, does not generate TFC forest layers, and has not been verified in-game.

## Related implementation

- `packs/behavior_pack/scripts/core/plant-worldgen-habitat-service.mjs`
- `tests/plant-worldgen-habitat-service.test.mjs`
- `packs/behavior_pack/data/wild-plant-worldgen-reference.json`
