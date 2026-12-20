# Crop seasonal dormancy accounting audit — 2026-12-20

## Finding
The crop runtime evaluated `growingSeasons` to stop stage growth, but still advanced nutrient uptake and total growth potential using the full elapsed interval. That contradicted `docs/spec/tfc-crop-seasonal-rules.md`, which defines a configured dormant season as a pause for growth, nutrient uptake, and growth-derived expiry.

## Change
- Added `seasonalElapsedHours`: elapsed time is counted for crop nutrient/lifecycle growth accounting only when `seasonEvaluation.canGrow` is true.
- Stage growth was already gated by `cropCanGrow`; it remains unchanged.
- The crop clock still advances to `nowGameTick`, so dormant time is not replayed as catch-up growth when the next season begins.
- Unconfigured season lists remain unrestricted; no per-crop seasons were invented.

## Validation
- Added regression tests for configured dormancy, unrestricted profiles, and clock advancement.
- This is static/Node test coverage only. Bedrock 26.60 in-game seasonal transitions still require a world test.
