# Generated Bedrock ore features

The generator at `tools/generate-ore-vein-features.mjs` compiles only profiles whose replacement behavior maps cleanly to Bedrock's ordered `minecraft:ore_feature.replace_rules` structure.

## Current output

- 19 generated feature JSON files under `packs/behavior_pack/features/`.
- 27 weighted or multi-output profiles are withheld because ordered replacement rules cannot preserve TFC's weighted selection.
- 5 pipe/dike profiles are withheld because the native ore feature is a blob placer, not a pipe geometry.
- 1 kaolin profile is withheld because it has no ore replacement group and depends on special indicator placement.

## Adaptation boundary

The generator uses TFC `size` as the initial Bedrock `count` value. This is a transparent tuning proxy, not a proven one-to-one conversion of TFC geometry. Native ore features produce a blob/cluster and cannot reproduce TFC disc geometry exactly.

The feature JSONs are definitions only. They are **not connected** to `feature_rules`, biome filters, placement groups, or Y/depth conversion. They therefore do not generate in new chunks yet.

## Commands

- `npm run generate:ore-features`: regenerate feature JSON files.
- `npm run check:ore-features`: verify generated files match source data; included in `npm run verify`.

## Schema reference

The feature schema uses `count`, `description.identifier`, and ordered `replace_rules` containing `places_block` and `may_replace`. The file name must match the feature name.

- Microsoft Learn: https://learn.microsoft.com/en-us/minecraft/creator/reference/content/featuresreference/examples/features/minecraftore_feature?view=minecraft-bedrock-stable
- Mojang Bedrock samples: https://mojang.github.io/bedrock-samples/Features.html
