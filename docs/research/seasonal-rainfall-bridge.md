# Seasonal rainfall bridge (TFC 1.21.x)

## Implemented behavior

- Soil state stores `rainfallVariance`, clamped to `[-1, 1]`, and `annualRainfallMm` (nullable, 0–500 mm).\n- `applyRegionalClimateToSoil()` accepts only explicit `averageRainfall` and `rainfallVariance` values from a regional climate source, preserves existing soil fertility/hydration/nutrients, and rejects out-of-range data.
- The default is `0`, which means no seasonal rainfall swing. This is intentional: a universal non-zero value would invent the same monsoon/dry-season pattern for every biome.
- Soil hydration applies the existing TFC-shaped seasonal rainfall curve using that soil's variance and the hemisphere phase.
- Offline elapsed intervals are averaged across the elapsed days; intervals of 96 or more TFC calendar days use the annual mean.

## Source alignment

TFC 1.21.x describes annual rainfall as a regional value (0–500 mm) and seasonal variation as dependent on region and longitude. The upstream `AnnotateClimate` generation task derives rainfall variance from distance to the west coast plus noise, fades it near region edges, and clamps it to `[-1, 1]`. The Field Guide also notes that the season and local climate influence precipitation.

References:
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/src/main/java/net/dries007/tfc/world/region/AnnotateClimate.java
- https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/1.21.x/resources/generate_book.py
- https://github.com/TerraFirmaCraft/Documentation/blob/main/1.21.x/custom.md

## Deferred integration

The Bedrock project's custom terrain/climate generation is intentionally postponed. Until it can provide regional rainfall variance, new farmland remains at the neutral default. Existing biome-family rainfall multipliers remain an approximation and are not a substitute for annual rainfall or regional variance. Do not add a guessed universal variance. When terrain climate data becomes available, pass its measured/generated `averageRainfall` and `rainfallVariance` through `applyRegionalClimateToSoil()` and preserve them in saved soil state. Annual rainfall is stored for later hydrology/groundwater calibration; it is deliberately not converted into per-rain-event hydration yet because the rainy-day frequency/intensity model has not been established.

## Validation

Service tests cover default, explicit, and out-of-range variance normalization. Runtime integration tests assert that soil-specific variance is passed to the seasonal interval calculation. Static and in-game validation are still required; CI status must be checked per commit.


## Spreading crop suitability

Pumpkin/melon-style spreading crops previously selected any adjacent air tile above a broad list of soil blocks. The runtime now reads the candidate tile's soil state and local temperature, then applies the same crop profile suitability check used by ordinary crop growth before allowing fruit placement. The existing neighbor cap and spread chance are unchanged. This prevents fruit from spreading into locally unsuitable temperature or hydration conditions without inventing a separate set of crop limits.


## Fruit-plant climate fallback

Fruit bushes and trees now resolve hydration in this order:
1. Persisted live soil hydration, when available.
2. Persisted regional `annualRainfallMm`, converted on the existing TFC climate scale (10 mm per hydration point, capped at 60).
3. Existing biome-family rainfall estimate as a fallback only.

This preserves local soil simulation as the primary signal while allowing explicitly supplied regional rainfall to influence newly planted or not-yet-simulated fruit plants. It does not fabricate annual rainfall values. A runtime integration test guards this precedence.


## Berry-bush spread suitability

Spreading berry bushes now check the destination tile's own fruit-plant climate before colonizing it. The check uses the same local temperature, saved soil hydration, regional annual-rainfall fallback, and biome fallback as established fruit plants. A destination with a compatible soil block but unsuitable climate is skipped. The existing spread chance and height cap are unchanged. A runtime integration test guards this condition.


## Fruit-plant profile consistency audit

The automated service tests now compare the shipped `fruit-plants.json` dataset against the runtime fruit-plant profiles, including all 20 species and all 8 fruit-tree growth durations. A second audit requires every fruit-plant species to have exactly one climate profile, rejects orphan climate entries, and validates temperature and hydration ranges. This prevents seasonal data, runtime behavior, and climate suitability from silently drifting apart.


## Fruit plant item/block registration audit

The fruit-plant service test now reads the actual Behavior Pack JSON definitions. For every one of the 20 species it verifies that the configured fruit product resolves to an item with the matching identifier. For all 8 fruit trees it additionally checks the sapling item, block-placer target, sapling block runtime component, and leaves block runtime component. For berry bushes and the banana plant it checks the placed block's `tfc:fruit_plant` component points back to the correct species. This is a registration consistency audit, not a claim that every TFC item or every visual asset is complete.


## Crop item and block registration audit

The agriculture test suite already verifies that all 29 crop profiles have valid climate/nutrient fields and that each configured seed and harvest output resolves to a real Behavior Pack item definition. It also checks the canonical `data/crops.json` mirror. A further integration test now verifies that the generic crop block's `tfc:crop_type` state covers exactly the 29 runtime crop IDs, and that spreading crops (pumpkin and melon) resolve to their configured fruit block definitions. This is a repository registration audit; it does not claim that every crop's visuals or in-world balance has been playtested.



## Crop block lifecycle and two-block state audit

The crop block registration audit also checks the shared lifecycle state contract used by runtime crop updates:

- Growth age has the four expected stages (0–3).
- Vertical structure has explicit lower and upper parts.
- Health state distinguishes healthy and dead crops.
- The crop-growth component and looping tick component are present.
- Every crop profile marked as two-block has a seed and harvest item mapping.

This is a repository-level schema and profile consistency check. It does not replace an in-world test of upper-half placement, removal, or visual rendering.



## Crop water and climbing-stick requirements

The official TFC 1.21.x crop definitions distinguish water-dependent crops, ordinary double crops, and climbing crops. Rice is the freshwater-dependent crop. Green beans and tomato are climbing crops: they can be planted without a support item, but a wooden stick is attached to the lower crop block to install the upper half and unlock growth beyond the lower-stage limit. This is not an adjacent trellis-block requirement.

Tomato uses the pickable climbing-crop behavior. Its first-fruit slot is empty, so it is harvested at the mature stage and then regrows while retaining its stick and upper half. Bell peppers are pickable single-block crops: the first harvest stage yields green peppers, while the final stage yields the mature red or yellow variety.

Bedrook mirrors this with a `tfc:has_stick` crop state, an optional `minecraft:stick` interaction, per-crop lower/upper stage counts, and a separate first-harvest stage for peppers. The former non-TFC `tfc:trellis` block, item, recipe, and registry entries are removed.

Reference implementation:
- `src/main/java/net/dries007/tfc/common/blocks/crop/ClimbingCropBlock.java`
- `src/main/java/net/dries007/tfc/common/blocks/crop/PickableClimbingCropBlock.java`
- `src/main/java/net/dries007/tfc/common/blocks/crop/PickableCropBlock.java`
- `src/main/java/net/dries007/tfc/common/blocks/crop/Crop.java`

Runtime and in-game behavior still require Node test execution and Bedrock 26.60 verification.
## Bell pepper harvest item correction

The crop registration audit found that both red and yellow bell pepper crop profiles pointed to the green bell pepper item. The profiles and canonical crop JSON now point to separate red/yellow harvest IDs, and matching food item definitions have been added to the Behavior Pack and item catalogue. A regression test checks that the two varieties produce distinct registered items. The previous shared green-pepper output was a real content mapping defect, not just a missing audit.


## Two-block crop break resolution

The agriculture service now owns the pure break-resolution contract for two-block crops. It normalizes the anchor position, expected counterpart part, counterpart match, and harvest stage for either lower-half or upper-half breaks. Runtime cleanup uses this result so the crop anchor and harvest age are derived consistently. Automated tests cover both break directions and reject unrelated or malformed neighboring blocks. Actual block removal remains subject to Bedrock in-game integration testing.


## Crop nutrient scale and official NPK parity

TFC crop definitions use signed N/P/K values: positive values are consumed by the crop, while negative values are returned to the soil. `CropHelpers` applies the `1/(12 calendar days)` consumption constant and uses `IFarmland.produceNutrients` for negative values. That return path applies the official `0.3 + 0.7 × nutrientSatisfaction` factor and multiplies by actual crop growth.

Bedrook soil stores N/P/K on a 0–100 scale. Crop profile `nutrientEffects` store the signed official values as fractions of 100, so the runtime must multiply positive return effects by 100 before applying growth, soil-fertility, and the TFC baseline factor. This conversion was missing, making soil restoration up to 100 times too small. Three cover-crop profiles were also pre-scaled by an extra 0.3; those values now match the official signed crop data.

Regression coverage checks the baseline return for wheat and canola, plus the official NPK parity table for all crop profiles. Source references:
- `src/main/java/net/dries007/tfc/common/blocks/crop/CropHelpers.java`
- `src/main/java/net/dries007/tfc/common/blockentities/IFarmland.java`
- `resources/constants.py`

Node tests and Bedrock 26.60 in-game verification remain pending.

## NPK restoration unit correction

The official TFC crop definitions store signed nutrient values on a 0–100 scale, while TFC farmland normalizes its internal nutrient stock to 0–1. Bedrook stores soil stock on a 0–100 scale but keeps crop-profile `nutrientEffects` as the signed TFC value divided by 100. The runtime now converts the positive return fraction back to Bedrock soil units before applying growth, soil grade, and the official `0.3 + 0.7 × satisfaction` factor.

This corrects a 100× under-application of soil restoration. Alfalfa, canola, and radish also had an extra 0.3 scaling in their profile effects; those values now match the official TFC crop definitions. The parity audit compared all 29 crop profiles against `resources/constants.py` for growth stages, temperature/hydration ranges, NPK demand, and signed NPK effects with no remaining differences.

Source references:
- `src/main/java/net/dries007/tfc/common/blocks/crop/CropHelpers.java`
- `src/main/java/net/dries007/tfc/common/blockentities/IFarmland.java`
- `resources/constants.py`

Node tests and Bedrock 26.60 in-game verification remain pending.

## Crop nutrient interval requirement parity

TFC keeps the full nutrient requirement for each elapsed growth interval even when the crop has already reached its lifetime absorption cap. Actual soil consumption is capped by the remaining lifetime demand, but `nutrientsRequired` remains the uncapped interval amount for both soil-return efficiency and yield satisfaction. Bedrook now tracks these separately: `required` is the full interval requirement, while `remainingNeed` caps actual consumption. Regression tests cover long catch-up intervals and crops whose lifetime uptake is already full.

## Crop climate catch-up intervals

Official TFC `CropHelpers` advances crops in two-calendar-day intervals and checks temperature/hydration at both ends of each interval. Bedrook crop catch-up now follows the same interval size: it samples historical start/end temperature, seasonal rainfall hydration, and season state, then applies growth, NPK consumption/return, expiry, and yield-quality accumulation per interval. This avoids applying the current climate retroactively across a long unloaded period.

The official per-interval random growth multiplier (0.9–1.1) is not yet reproduced; Bedrook currently keeps the interval growth multiplier deterministic. In-game 26.60 validation is still pending.