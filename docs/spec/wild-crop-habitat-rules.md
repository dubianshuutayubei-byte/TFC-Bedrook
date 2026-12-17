# Wild crop habitat rules

The wild-crop climate selector is implemented in `packs/behavior_pack/scripts/core/wild-crop-habitat-service.mjs`.

- It uses average regional temperature and average annual rainfall, not the current day's weather.
- Temperature and rainfall bounds are inclusive.
- It deliberately does not require farmland hydration; wild crops use climate habitat rather than the planted-crop hydration system.
- All 29 crop types have explicit 1.21 Field Guide habitat ranges.
- `getWildCropsForClimate()` is a deterministic pure helper suitable for later vegetation/world-generation integration.

This is not yet wild-patch world generation or dormant/dead visual-state integration. Those remain separate tasks, and custom terrain generation stays deferred until the end.

Reference: [TFC 1.21 Field Guide — Wild Crops](https://terrafirmacraft.github.io/Field-Guide/ja_jp/the_world/wild_crops.html).
