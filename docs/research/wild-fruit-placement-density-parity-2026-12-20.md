# Wild fruit placement-density parity audit (2026-12-20)

## Scope

This audit compares Bedrock feature-rule placement rates with the official TerraFirmaCraft `1.21.x` placed-feature JSON. It does not claim equal in-world plant counts: Bedrock surface-pass chunk placement and Java placed-feature/biome-decoration execution are not identical systems.

## Confirmed source parity

Official source files:

- `src/main/resources/data/tfc/worldgen/placed_feature/plant/blackberry_bush.json`
- `.../raspberry_bush.json`
- `.../blueberry_bush.json`
- `.../elderberry_bush.json`

All four use `minecraft:rarity_filter` with `chance: 22`, after climate, heightmap, and in-square placement. Their Bedrock feature rules now use a 1/22 scatter chance rather than the previous 1/20 approximation.

Official fruit tree examples checked:

- `cherry.json`: rarity chance 50
- `green_apple.json`: rarity chance 50
- `banana.json`: rarity chance 50

The corresponding Bedrock rules already use 1/50. This audit leaves them unchanged.

## Important non-equivalences

Several stationary berry features (including strawberry, snowberry, bunchberry, gooseberry, cloudberry, and wintergreen berry) do not have the same simple rarity-filter chain in the official placed-feature files. Their official placement includes survival/replaceability predicates; strawberry additionally has a patch placed-feature with climate, groundwater, and forest constraints. Applying a guessed denominator to these plants would be false precision. Current Bedrock rates are retained as compatibility approximations pending a proper patch-feature and habitat conversion.

Cranberry is also structurally different: official placement samples the ocean-floor heightmap and checks water plus fluid-aware survival. The current Bedrock river-habitat tag and water-adjacent runtime rule are approximations, not exact parity.

## Interpretation

- The four spreading berries are now rate-aligned to the official rarity value (1/22).
- Fruit-tree rarity examples remain at 1/50.
- Fixed/stationary berries and cranberry remain explicitly marked as approximations.
- Biome replacement weights, climate/groundwater bands, forest density, feature-pass semantics, and block survival all affect realized counts. A denominator alone cannot predict plants per chunk.
- Realized density still requires a fresh-world in-game survey on Bedrock 26.60; static tests cannot establish that result.

## Verification

Automated tests assert the four spreading-berry rates and all twenty fruit-rule habitat/rate contracts. CI and CodeQL status must be checked for the commit containing this audit before calling it validated.
