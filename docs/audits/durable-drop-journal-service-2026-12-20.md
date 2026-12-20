# Durable drop journal service — 2026-12-20

## Pure journal service

`packs/behavior_pack/scripts/core/drop-recovery-service.mjs` provides a bounded, JSON-safe journal model:
- enqueue each unique drop token once;
- preserve dimension, location, item ID, amount, lore, and item dynamic properties;
- validate the journal version, entry shape, duplicate tokens, and 128-entry limit;
- mark `queued` as `attempting` before an external spawn;
- resolve a visible tagged entity as `delivered`;
- leave failed entity queries unchanged;
- classify an absent entity after an attempt as `uncertain`;
- prune only delivered records.

Invalid or oversized journals now fail closed. The loader no longer silently filters malformed entries or truncates older unresolved entries.

## Critical delivery semantics

A spawn and a world dynamic-property write are not atomic. An absent entity after an attempt may mean the spawn failed, but it may also mean the item moved or was picked up. The service therefore never automatically respawns an `attempting` or `uncertain` record. This reduces duplication risk at the cost of potentially requiring manual recovery.

Exactly-once delivery is not guaranteed.

## Integration status

This is still a pure service and test layer. It is **not yet connected** to world dynamic-property persistence, a scheduled recovery worker, or the barrel / large-vessel break handlers. Existing handlers retain their current per-container journals and tagged-entity logic.

Before runtime integration:
1. confirm supported Bedrock Script API serialization and world-property limits for the chosen payload;
2. implement a fail-closed journal read/write wrapper and tests;
3. add a bounded worker that processes only `queued` entries and persists `attempting` before `spawnItem`;
4. preserve item lore and supported dynamic properties when reconstructing ItemStacks;
5. migrate break handlers only after the persistence layer passes tests.

## Validation boundary

`tests/drop-recovery-service.test.mjs` checks JSON-safe metadata preservation, strict validation, idempotent enqueue, pre-spawn state transitions, failed-query deferral, ambiguous outcomes, pruning, and capacity limits.

These are Node-level pure-service tests. They do not prove Bedrock world-property persistence, entity-tag survival across reload, pickup behavior, or in-game recovery.
