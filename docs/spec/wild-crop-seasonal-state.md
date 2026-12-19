# Wild crop seasonal appearance state

The TFC 1.21 Field Guide describes wild crops as mature from June through October and visually dead outside that interval.

`getWildCropSeasonState(monthIndex)` maps the existing zero-based 12-month TFC calendar to a pure visual-state result:

- Month indices 5–9: `mature` appearance and harvest maturity.
- Month indices 0–4 and 10–11: `dead` appearance.
- Invalid month values: `unknown` with `valid: false`; callers must not apply a block state.

This state is also used by the wild-crop block permutations. `tools/generate-wild-crop-textures.mjs` creates four 16×16 PNG variants per crop, registers each texture in the terrain atlas, and generates the matching block permutations. CI runs the generator before validation and packaging. The generated pixel art is a first-pass Bedrock-native visual set; it still requires in-game inspection and artistic refinement.

Reference: TFC 1.21 Field Guide — Wild Crops: https://terrafirmacraft.github.io/Field-Guide/ja_jp/the_world/wild_crops.html
