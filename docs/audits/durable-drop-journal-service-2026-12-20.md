# Durable drop journal service — 2026-12-20

## Pure journal and storage services

`packs/behavior_pack/scripts/core/drop-recovery-service.mjs` provides a bounded, JSON-safe journal model:
- enqueue each unique drop token once;
- preserve dimension, location, item ID, amount, lore, and item dynamic properties;
- validate the journal version, entry shape, duplicate tokens, and 128-entry limit;
- mark `queued` as `attempting` before an external spawn;
- resolve a visible tagged entity as `delivered`;
- leave failed entity queries unchanged;
- classify an absent entity after an attempt as `uncertain`;
- prune only delivered records.

`packs/behavior_pack/scripts/core/drop-recovery-storage.mjs` adds an injected-world adapter for the `tfc:container_drop_journal` property. It distinguishes empty, valid, invalid, and unavailable storage; invalid data is never silently replaced with an empty journal. Serialization is bounded to 24,000 UTF-8 bytes as a conservative application limit. The official World API exposes `getDynamicPropertyTotalByteCount()` for monitoring aggregate usage and warns in its JSON example not to exceed property limits, but the current stable reference does not state a precise per-string maximum. The 24,000-byte cap is therefore an application safety margin, not a claim about the engine's exact limit.

## Bounded recovery worker

`packs/behavior_pack/scripts/core/drop-recovery-worker.mjs` now provides a dependency-injected batch worker:
- scans at most four eligible records per tick by default;
- starts at most two new spawn attempts per tick;
- queries for an existing tagged entity before any new spawn;
- persists `attempting` before calling the spawn adapter;
- persists `delivered` only after the adapter confirms that the entity has been spawned and tagged;
- converts an absent `attempting` record to `uncertain`, never automatically retrying it;
- defers when entity queries or journal persistence are unavailable.

The worker is currently a tested core service only. It is **not yet scheduled or wired into gameplay-runtime.js**, and no real entity-query or tag adapter has been connected.\n\n`packs/behavior_pack/scripts/core/drop-item-stack-codec.mjs` adds a loss-aware ItemStack snapshot/restore codec. It preserves lore and supported string, number, boolean, and Vector3 dynamic properties. It refuses unsupported property types and stackable items carrying custom dynamic properties rather than silently losing metadata. This codec is also not yet connected to the break handlers.

## Script API constraints checked\n\nThe stable Microsoft Learn Script API references confirm:\n- `World.getDynamicProperty` / `setDynamicProperty` support string values; `getDynamicPropertyTotalByteCount()` exposes aggregate world property size.\n- `ItemStack.getDynamicPropertyIds()` and `getDynamicProperty()` can enumerate metadata.\n- `ItemStack.setDynamicProperty()` is documented as working only with non-stackable items. Runtime restoration must therefore reject or specially handle dynamic-property-bearing stacks that are stackable; it must not assume arbitrary ItemStacks can accept custom properties.\n\nSources: [World API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/world?view=minecraft-bedrock-stable), [ItemStack API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/itemstack?view=minecraft-bedrock-stable).\n\n## Critical delivery semantics

A spawn and a world dynamic-property write are not atomic. An absent entity after an attempt may mean the spawn failed, but it may also mean the item moved or was picked up. The service therefore never automatically respawns an `attempting` or `uncertain` record. This reduces duplication risk at the cost of potentially requiring manual recovery.

Exactly-once delivery is not guaranteed.

## Integration status

The journal and storage adapter are still **not connected** to `initializeGameplay`, a scheduled recovery worker, or the barrel / large-vessel break handlers. Existing handlers retain their current per-container journals and tagged-entity logic.

Before runtime integration:
1. verify the target Bedrock Script API world dynamic-property string constraints and lifecycle timing;
2. add a bounded worker that processes only `queued` entries and persists `attempting` before `spawnItem`;
3. reconstruct ItemStacks while preserving lore and supported dynamic properties;
4. migrate break handlers only after the persistence layer passes tests.

## Validation boundary

The Node tests cover worker ordering and per-tick bounds, metadata preservation, strict validation, idempotent enqueue, state transitions, failed-query deferral, ambiguous outcomes, pruning, capacity limits, malformed storage, JSON round-tripping, and injected world API errors.

These tests do not prove Bedrock world-property persistence, entity-tag survival across reload, pickup behavior, or in-game recovery.
