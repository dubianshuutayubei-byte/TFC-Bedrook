# Durable drop journal service — 2026-12-20

## Added pure service

`packs/behavior_pack/scripts/core/drop-recovery-service.mjs` provides a bounded, JSON-serializable journal model:
- enqueue a unique token once;
- persist the transition from `queued` to `attempting` before an external spawn;
- resolve a visible tagged entity as delivered;
- defer if the entity query fails;
- classify an absent entity after an attempt as ambiguous;
- prune delivered records.

The journal is capped at 128 entries to prevent unbounded world-property growth.

## Critical delivery semantics

This service deliberately does not retry an `attempting` record when no tagged entity is visible. An absent entity may mean the spawn failed, but it may also mean the item moved outside the scan radius or was picked up. Automatically spawning again could duplicate an item.

This chooses at-most-once spawn attempts over guaranteed delivery. Exactly-once delivery cannot be guaranteed by separate entity-spawn and dynamic-property writes without a stronger engine-provided transaction or durable item identity that survives pickup.

## Integration status

This commit adds and tests the pure journal service only. Existing barrel and large-vessel break handlers have not yet been migrated to it; they continue using their current per-container journal and tagged-entity reconciliation. The next implementation step is to add world dynamic-property persistence, a bounded retry scheduler for records still in `queued`, and integration tests before switching the break handlers.

## Tests

`tests/drop-recovery-service.test.mjs` covers serialization, idempotent enqueue, pre-spawn attempt marking, failed-query deferral, tagged-entity reconciliation, ambiguous outcomes, safe queued attempts, pruning, and capacity bounds.

Static tests do not prove Bedrock world persistence, entity tag survival after reload, or in-game pickup behavior.
