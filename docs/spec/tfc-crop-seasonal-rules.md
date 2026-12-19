# TFC crop season integration

## Calendar mapping

The Bedrock calendar uses the same 96-day year as the climate service: twelve 8-day months. The crop-season adapter maps those month indices to the twelve Early/Mid/Late season slots:

| Calendar month index | Crop season |
|---:|---|
| 0 | early_winter |
| 1 | mid_winter |
| 2 | early_spring |
| 3 | mid_spring |
| 4 | late_spring |
| 5 | early_summer |
| 6 | mid_summer |
| 7 | late_summer |
| 8 | early_autumn |
| 9 | mid_autumn |
| 10 | late_autumn |
| 11 | late_winter |

This corresponds to the TFC calendar: Spring is March–May, Summer June–August, Autumn September–November, and Winter December–February.

## Runtime behavior

- Planting checks the optional `plantingSeasons` profile field before consuming a seed.
- Crop growth checks the optional `growingSeasons` field. When the current season is outside that window, growth points, nutrient uptake, and growth-derived expiry potential are paused; normal climate, hydration, and light checks resume in an allowed season.
- Harvest checks the optional `harvestSeasons` field both when the status form is opened and again after the asynchronous form closes, before any crop reset or output delivery.
- Missing season lists remain unrestricted. This is intentional: existing crop profiles continue to use their climate, hydration, light, water, support, and nutrient requirements until a per-crop seasonal window is confirmed from the 1.21 Field Guide or source data.
- Non-empty season lists must contain unique values from the twelve supported season slots. The crop profile validator rejects malformed or duplicate values.

## Wild crop season

The 1.21 Field Guide states that wild crops are mature only from June through October and appear dead outside that interval. The Bedrock runtime now lazily plans deterministic wild-crop patches in loaded overworld chunks as players enter them. Candidate placement checks natural ground, local climate and elevation, rainfall, replaceable vegetation, and the hemisphere-adjusted seasonal appearance. Freshwater surfaces are reserved for wild rice; terrestrial crops are rejected on water. Mature spreading crops may create adjacent fruit, and seasonal block ticks switch wild crops between mature and dead appearances. This is player-proximity-driven chunk vegetation placement, not a custom terrain or biome generator.

## Scope and verification

The integration is deterministic and uses the existing TFC calendar date. It does not add a new timer or per-block polling loop. Bedrock in-world behavior still requires a device test. The CI suite must be checked against the latest pushed commit before treating the change as verified.

Reference: TFC 1.21 Field Guide, Core Mechanics → Calendar and Climate.
