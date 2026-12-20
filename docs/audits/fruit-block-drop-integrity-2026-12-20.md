# Pumpkin and melon fruit block drop audit — 2026-12-20

Static audit for the two standalone fruit blocks. It verifies each block identifier, matching edible item identifier, `tfc:consume_food.itemId`, and the `playerBreakBlock` drop route. The runtime helper attempts a world item entity first and falls back to player inventory delivery. This is source-level coverage only: it does not prove Bedrock event delivery, loot behavior, or actual item pickup in a live world.
