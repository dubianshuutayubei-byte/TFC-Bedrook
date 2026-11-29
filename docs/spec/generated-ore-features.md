# Generated Bedrock ore features and placement rules

The generators compile the official TFC 1.21.x vein catalogue into Bedrock feature definitions and, where the placement parameters can be translated without inventing semantics, feature rules.

## Generated definitions

- 19 direct `minecraft:ore_feature` JSON files under `packs/behavior_pack/features/`.
- The generator uses TFC `size` as Bedrock `count`, a first-pass tuning proxy only. Bedrock's ore feature has a block count but no exposed control for TFC disc, metaball cluster, or pipe geometry.
- 27 weighted/multi-output profiles use a separate weighted scatter chain: host-specific `minecraft:single_block_feature` definitions preserve the weighted output list, `minecraft:aggregate_feature` tries the mutually exclusive host groups, and `minecraft:scatter_feature` distributes the attempts. This adds 138 host features plus 27 aggregate and 27 scatter features.
- 5 pipe/dike profiles are withheld because neither the ore blob nor scatter approximation reproduces TFC pipe geometry.
- 1 kaolin profile is withheld because it uses special layered-clay/indicator behavior and has no ordinary block replacement list.

## Generated placement rules

- 42 `minecraft:feature_rules` JSON files under `packs/behavior_pack/feature_rules/` (16 direct ore features + 26 weighted scatter chains).
- Each rule makes one placement attempt per chunk with `scatter_chance: { "numerator": 1, "denominator": rarity }`. TFC 1.21.x documentation defines `rarity` as the average frequency of one occurrence per that many chunks.
- X/Z are scattered uniformly across the chunk (0 through 15); Y is scattered uniformly across the source absolute bounds.
- The lower Y bound is clamped to -64, the Bedrock Overworld minimum. This is a compatibility adaptation, not source parity.
- `project` and `project_offset` profiles are withheld until a surface-relative Y conversion is implemented.
- `placement_pass` is `underground_pass`.

## Biome-tag contract (not yet wired to biome definitions)

Feature rules intentionally target project-owned biome tags rather than every vanilla Overworld biome:

| TFC placement group | Required Bedrock biome tag |
| --- | --- |
| `veins` | `tfc_veins` |
| `river` | `tfc_river_veins` |
| `montane` | `tfc_montane_veins` |
| `collisional_mountains` | `tfc_collisional_mountains_veins` |
| `kaolin` | `tfc_kaolin_veins` |

When a profile belongs to both `veins` and a more specific group, the generator selects the more specific group to avoid registering duplicate feature rules. These tags must be added to the matching custom biome definitions before any rule can attach. No TFC custom biome definitions are connected by this change; therefore the rules are currently dormant in worlds without those biome tags.

## Automated worldgen reference audit

`tools/audit-worldgen.mjs` validates feature/rule filename identifiers, ore block references, rule-to-feature references, placement pass names, scatter ranges, and custom biome-tag declarations. It runs as `npm run audit:worldgen` inside `npm run verify`.

At the current stage, 42 rules refer to five project-owned biome tags, but no custom biome definitions have been added yet. The audit reports these tags as unresolved warnings rather than pretending that the rules are active. Four top-level feature definitions remain unattached: three direct ore features and one weighted scatter chain, all of which require surface-relative projection.

## Adaptation boundaries

The definitions are not full TFC parity. The native ore feature is blob-like; it cannot reproduce TFC's flat disc or long pipe shapes. TFC density, indicator blocks, surface projection, host geology sampling across a regional vein, and cross-chunk continuity are not represented by these feature rules. In weighted chains, TFC `size` is used as the scatter iteration count and Gaussian extent proxy; this is not an exact conversion of TFC metaball/disc volume. The region ore-vein service remains a separate planning/geometry layer and is not called by Bedrock's worldgen pipeline.

The rules and definitions are static data. Their presence does not prove that Bedrock 26.60 accepts every referenced custom block, that the target biome tags exist, or that ore generation works in-game. Those checks require pack loading and new-world runtime testing.

## Commands

- `npm run generate:ore-features`: regenerate ore feature JSON files.
- `npm run check:ore-features`: verify feature JSON files match source data.
- `npm run generate:ore-feature-rules`: regenerate feature rule JSON files.
- `npm run check:ore-feature-rules`: verify rule JSON files match source data; included in `npm run verify`.
- `npm run generate:weighted-ore-features`: generate host-specific weighted scatter chains.
- `npm run check:weighted-ore-features`: verify weighted feature chains match source data; included in `npm run verify`.

## References

- [TFC 1.21.x Ore Veins](https://terrafirmacraft.github.io/Documentation/1.21.x/worldgen/features/veins/): rarity, density, Y bounds, projection, and vein shape semantics.
- [TFC 1.21.x Biome Documentation](https://terrafirmacraft.github.io/Documentation/1.21.x/worldgen/biomes/): biome placement tags.
- [Microsoft Learn: minecraft:ore_feature](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/featuresreference/examples/features/minecraft_ore_feature?view=minecraft-bedrock-stable): ore feature definition and replacement behavior.
- [Microsoft Learn: minecraft:single_block_feature](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/featuresreference/examples/features/minecraft_single_block_feature?view=minecraft-bedrock-stable): weighted block selection per placement.
- [Microsoft Learn: minecraft:aggregate_feature](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/featuresreference/examples/features/minecraftaggregate_feature?view=minecraft-bedrock-stable): shared-position host-specific feature chain.
- [Microsoft Learn: Feature Rules](https://learn.microsoft.com/en-us/minecraft/creator/reference/content/featuresreference/examples/featuresintroduction?view=minecraft-bedrock-stable): feature attachment and placement passes.
- [Mojang Bedrock Samples: Feature Rules](https://mojang.github.io/bedrock-samples/Features.html): feature attachment, biome filters, and scatter distributions.
