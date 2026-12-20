# TFC ForestType reference service — 2026-12-20

## What was added

A small, deterministic reference service now models all 29 enum identifiers from the official TFC 1.21.x `ForestType.java` source:
- exact enum ID normalization;
- density level (0–4);
- forest subtype;
- the `isFullForest` classification used by the official edge-layer transformation;
- exact `forest_types` list matching, including unknown-data behavior.

## Source-derived rules

Official source: https://github.com/TerraFirmaCraft/TerraFirmaCraft/blob/v4.2.16/src/main/java/net/dries007/tfc/world/chunkdata/ForestType.java

The enum contains 29 distinct forest types. `SPARSE` has density **0** in the pinned source (not 2); this value is checked against the JSON source snapshot in the test suite. Density is not a unique identifier: multiple types share the same density. The official `ForestEdgeLayer` considers only primary and secondary subtypes to be full forest. Edge, dead, savanna, sparse, shrubland, clearing, and grassland are not full forest for that check.

## Safety against false inference

The service accepts only an explicit official enum ID. It deliberately rejects vanilla biome IDs and generic names such as `forest`. It does not scan nearby trees or derive a value from a biome tag. If no exact sample exists, callers receive `null` / unknown rather than a guessed density.

## Scope

This is a source-parity data utility, not a forest worldgen implementation. It is not connected to Bedrock chunk generation or runtime persistence. Recreating the actual TFC forest field requires porting its seeded noise and layered transformations and is part of the deferred terrain/worldgen phase.
