# Crop growth-stage geometry — 2026-12-20

## Change

The generic crop block now selects one of four registered Bedrock geometries from its existing `tfc:age` state.

- Age 0: 4/16 block-height sprout.
- Age 1: 7/16 block-height young plant.
- Age 2: 11/16 block-height developing plant.
- Age 3: 15/16 block-height mature plant.

Each stage uses crossed thin planes and keeps the existing `tfc_crop` atlas material, collision/selection behavior, crop type state, two-block part state, condition state, and runtime growth component.

## Scope and limitations

This is a growth-silhouette improvement, not species-specific artwork. All 29 crop types still share the current atlas texture. Dead/healthy tinting, crop-specific leaf silhouettes, fruit/flower details, and Bedrock 26.60 in-game rendering validation remain outstanding.

## Validation

Static tests verify all four age states map to existing geometry identifiers and that geometry heights increase monotonically. These tests do not replace in-game rendering checks.
