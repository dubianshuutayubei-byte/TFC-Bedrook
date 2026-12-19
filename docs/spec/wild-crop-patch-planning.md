# Wild crop patch planning

The pure planner is implemented in `packs/behavior_pack/scripts/core/wild-crop-patch-planner.mjs`.

## Current behavior

- Selects crop IDs only from the 29 climate ranges in `wild-crop-habitat-service.mjs`.
- Produces a stable set of candidate local X/Z positions for a world seed and chunk coordinate.
- Keeps candidate positions inside the 16×16 chunk.
- Exposes bounded candidate density and patch radius so later runtime integration can tune work per chunk.
- Does not import Minecraft APIs, access chunks, place blocks, or trigger chunk loads.

## Required runtime checks before placement

A future Bedrock integration must independently verify the target dimension, surface block, replaceability, light/space, nearby vegetation density, and whether the chunk has already been processed. It must also avoid repeated scans on every tick and persist or deterministically derive chunk completion state.

This planner is an algorithmic preparation step, not completed in-world wild-crop generation. Bedrock 26.60 device testing remains required. Custom terrain generation remains deferred until the final project phase.
