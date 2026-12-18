# Wild crop seasonal appearance state

The TFC 1.21 Field Guide describes wild crops as mature from June through October and visually dead outside that interval.

`getWildCropSeasonState(monthIndex)` maps the existing zero-based 12-month TFC calendar to a pure visual-state result:

- Month indices 5–9: `mature` appearance and harvest maturity.
- Month indices 0–4 and 10–11: `dead` appearance.
- Invalid month values: `unknown` with `valid: false`; callers must not apply a block state.

This is a data-level helper only. It does not place vegetation, change block permutations, or create a tick loop. Runtime integration must update state only at calendar-month transitions and must preserve existing chunk/vegetation safety checks.

Reference: TFC 1.21 Field Guide — Wild Crops: https://terrafirmacraft.github.io/Field-Guide/ja_jp/the_world/wild_crops.html
