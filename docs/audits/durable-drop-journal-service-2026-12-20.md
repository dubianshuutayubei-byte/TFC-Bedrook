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

`packs/behavior_pack/scripts/core/drop-recovery-storage.mjs` adds an injected-world adapter for the `tfc:container_drop_journal` property. It distinguishes empty, valid, invalid, and unavailable storage; invalid data is never silently replaced with an empty journal. Serialization is bounded to 24,000 characters as a conservative application limit pending verification against the target runtime's documented property constraints.

## Critical delivery semantics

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

The Node tests cover metadata preservation, strict validation, idempotent enqueue, state transitions, failed-query deferral, ambiguous outcomes, pruning, capacity limits, malformed storage, JSON round-tripping, and injected world API errors.

These tests do not prove Bedrock world-property persistence, entity-tag survival across reload, pickup behavior, or in-game recovery.
