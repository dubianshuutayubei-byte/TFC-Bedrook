# Farmland hydration parity audit (TFC 1.21.x)

Date: 2026-12-13

## Official TFC behavior inspected

Source files on the official `TerraFirmaCraft/TerraFirmaCraft` `1.21.x` branch:

- `src/main/java/net/dries007/tfc/common/blocks/soil/FarmlandBlock.java`
- `src/main/java/net/dries007/tfc/common/blockentities/IFarmland.java`
- `src/main/java/net/dries007/tfc/common/blocks/crop/CropBlock.java`

The official farmland hydration calculation in `FarmlandBlock.getInstantHydrationFromRainHydration`:

1. A crop block directly above farmland that contains a hydrating fluid receives 100 hydration.
2. Otherwise, a hydrating source block in range contributes 40 points.
3. Rain contributes up to 60 points.
4. The sum is multiplied by a soil hydration multiplier and clamped to 0..100.
5. The soil hydration multiplier is 2.0 for blocks in `INCREASES_SOIL_HYDRATION`, 0.5 for blocks in `DECREASES_SOIL_HYDRATION`, and 1.0 otherwise.

The water search uses `findMinCostWater`: horizontal offsets `dx,dz=-4..4`, vertical offsets `dy=-1..0`, and cost `max(abs(dx), abs(dz)) - 2*dy`. A source is present when the minimum cost is less than 5. This is a 9×9 same-level search plus a 5×5 search one block below (106 candidate positions).

The official crop block reads hydration from the farmland below. Waterlogged crops are handled as the 100-hydration special case.

## Bedrock implementation in this change

- Added a pure `calculateFarmlandHydration(rainHydration, hasWaterSource, soilMultiplier)` helper.
- Added the exact 106-position cost-below-5 scan offset table.
- Runtime water-source detection uses the shared fixed offset table and exits at the first fresh-water match.
- Soil state now stores `waterSourcePresent` as a cached boolean; `null` means a legacy state has not yet been sampled and triggers a direct lookup.
- Soil tick stores the sampled water-source result rather than repeatedly adding an arbitrary 0.5 hydration per elapsed hour or changing evaporation solely because water is nearby.
- Crop growth evaluation, spreading-crop suitability, and crop status use effective farmland hydration.
- Waterlogged fresh-water crops use the 100-hydration special case.

## Deliberately incomplete / follow-up work

This change does **not** claim complete hydration parity:

- When regional `annualRainfallMm` is available, crop hydration now uses the TFC 96-day seasonal rainfall factor and maps instantaneous rainfall from 0..600 mm/year to 0..60 hydration points. If regional annual rainfall is unknown, the runtime deliberately falls back to the existing Bedrock rainfall/evaporation soil hydration state; that fallback is still an approximation.
- The represented Bedrock substrate mapping now applies the official multipliers to `minecraft:clay` (2.0), `minecraft:sand`, `minecraft:red_sand`, and `minecraft:gravel` (0.5), with 1.0 as the default. The full official TFC `CLAYS`, `GRAVELS`, and `SANDS` tag membership is broader than the substrate IDs currently represented in this Bedrock pack, so additional TFC-specific clay blocks remain to be mapped if/when added.
- The runtime's fresh-water predicate excludes ocean biomes as a practical Bedrock approximation of TFC's hydrating-fluid tag. Exact fluid-tag equivalence cannot be assumed.
- Water-source presence is cached and refreshed on the farmland soil tick. A water block placed or removed between soil ticks can therefore be reflected after the next update rather than immediately.
- No in-game Bedrock 26.60 validation has been performed.

## Regression coverage

- Pure service tests cover rain-only hydration, water-source bonus, multiplier bounds, waterlogged-style full hydration values, and all 106 scan offsets.
- Runtime integration tests verify the water scan, cache wiring, crop-growth/status integration, and the waterlogged-crop special case.
- CI results must be checked against the PR head commit; repository tests are not a substitute for in-game testing.
