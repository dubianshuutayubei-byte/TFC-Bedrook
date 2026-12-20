# Cranberry water-adjacent placement (2026-12-20)

## Change

- Added `minecraft:placement_filter` to `tfc:plant/cranberry_bush`.
- The filter accepts a neighboring `minecraft:water` or `minecraft:flowing_water` block on any of the six faces.
- The existing wild cranberry single-block feature already enables both `enforce_placement_rules` and `enforce_survivability_rules`; the generation placement now has the same local water requirement as the runtime habitat check.
- Added a static regression test that checks the six-face filter and both feature enforcement flags.

## What this does and does not reproduce

This closes the previous gap where cranberry world generation only checked a river biome tag and could place the bush away from water. The river tag remains a broad regional gate; the block placement filter adds a local adjacent-water gate.

This is still not a complete reproduction of TFC's fluid-aware cranberry feature:
- The Bedrock implementation places the bush adjacent to water; it does not make the bush itself waterlogged.
- The filter recognizes the listed vanilla source/flowing water block IDs, not arbitrary modded fluids.
- The actual interaction between `minecraft:placement_filter`, feature generation, and block survival must still be confirmed in Minecraft Bedrock 26.60 in a test world.

## References

- Microsoft Learn, `minecraft:placement_filter`: https://learn.microsoft.com/en-us/minecraft/creator/reference/content/blockreference/examples/blockcomponents/minecraftblock_placement_filter?view=minecraft-bedrock-stable
- Microsoft Learn, Features introduction and feature-rule placement: https://learn.microsoft.com/en-us/minecraft/creator/reference/content/featuresreference/examples/featuresintroduction?view=minecraft-bedrock-stable
- Official TFC 1.21.x source behavior remains the reference target; Bedrock's adjacent-water rule is a compatibility approximation, not a claim of identical Java fluid placement.
