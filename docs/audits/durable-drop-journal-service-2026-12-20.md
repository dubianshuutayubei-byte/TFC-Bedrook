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

The worker is currently a tested core service only. It is **not yet scheduled or wired into gameplay-runtime.js**, and no real entity-query or tag adapter has been connected.

`packs/behavior_pack/scripts/core/drop-item-stack-codec.mjs` adds a loss-aware ItemStack snapshot/restore codec. It preserves lore, nameTag, keepOnDeath, lockMode, Adventure-mode canDestroy/canPlaceOn lists, and supported string, number, boolean, and Vector3 dynamic properties. It refuses unreadable metadata, unsupported property types, unknown lock modes, and stackable items carrying custom dynamic properties rather than silently losing data. The snapshot has an explicit metadata version. This remains a documented-field codec, not a generic serializer for arbitrary custom item-component state, and it is not yet connected to the break handlers.

## Script API constraints checked

The stable Microsoft Learn Script API references confirm:
- `World.getDynamicProperty` / `setDynamicProperty` support string values; `getDynamicPropertyTotalByteCount()` exposes aggregate world property size. The JSON example explicitly warns not to exceed engine property limits, but the inspected reference does not state a precise per-string maximum.
- `ItemStack.isStackable` is a documented read-only property. The codec's stackability guard therefore uses a real API property, not an inferred field.
- `ItemStack.getDynamicPropertyIds()` and `getDynamicProperty()` can enumerate metadata; `setDynamicProperty()` is documented as working only with non-stackable items.
- `ItemStack.clone()` creates an exact copy including custom data and properties. This is useful while an ItemStack is still available in memory, but it does not serialize the stack for a durable JSON journal.

**Important codec boundary:** the codec now covers the documented mutable fields `nameTag`, `keepOnDeath`, `lockMode`, `canDestroy`, and `canPlaceOn`, in addition to lore and supported dynamic properties. It still does not generically serialize arbitrary mutable custom item-component state or intrinsic item-definition components. Do not describe it as a universal full-fidelity serializer. Runtime integration must fail closed when it encounters unsupported per-stack state.

Sources: [World API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/world?view=minecraft-bedrock-stable), [ItemStack API](https://learn.microsoft.com/en-us/minecraft/creator/scriptapi/minecraft/server/ItemStack?view=minecraft-bedrock-stable).

## Critical delivery semantics

A spawn and a world dynamic-property write are not atomic. An absent entity after an attempt may mean the spawn failed, but it may also mean the item moved or was picked up. The service therefore never automatically respawns an `attempting` or `uncertain` record. This reduces duplication risk at the cost of potentially requiring manual recovery.

Exactly-once delivery is not guaranteed.

## Integration status

The journal and storage adapter are still **not connected** to `initializeGameplay`, a scheduled recovery worker, or the barrel / large-vessel break handlers. Existing handlers retain their current per-container journals and tagged-entity logic.

Before runtime integration:
1. verify exact runtime behavior and size limits on Bedrock 26.60; the current manifest pins `@minecraft/server` 2.11.0, so the stable docs must be checked against that package version;
2. complete a full-fidelity or fail-closed ItemStack snapshot policy, including name tags, keep-on-death, lock mode, adventure restrictions, and mutable components;
3. add a bounded worker that processes only `queued` entries and persists `attempting` before `spawnItem`;
4. reconstruct ItemStacks and verify entity tags and journal persistence across reloads;
5. migrate break handlers only after the persistence layer passes automated tests and a Bedrock 26.60 in-game test plan.

## Validation boundary

The Node tests cover worker ordering and per-tick bounds, metadata preservation, strict validation, idempotent enqueue, state transitions, failed-query deferral, ambiguous outcomes, pruning, capacity limits, malformed storage, JSON round-tripping, and injected world API errors.

These tests do not prove Bedrock world-property persistence, entity-tag survival across reload, pickup behavior, or in-game recovery.


## Atomic batch enqueue preparation

The pure journal service now exposes `enqueueRecoverableDrops(journal, records)` for container-break batches. It validates every record before returning a new journal, deduplicates existing tokens, and rejects capacity overflow as a whole rather than returning a partial batch. This is an in-memory atomic preparation step only: callers must still persist the complete new journal successfully before clearing any source container state. It does not make the world-property write and block-break event atomic, and it is not yet connected to either vessel break handler.


## Versioned ItemStack snapshot validation

The journal validator now recognizes metadata version 1 emitted by the ItemStack codec. It validates and preserves `nameTag`, `keepOnDeath`, `lockMode`, adventure restrictions, and typed dynamic properties (including Vector3). Legacy unversioned test/record shapes remain accepted for compatibility, while malformed versioned snapshots fail closed. Service-level and world-storage round-trip tests cover the complete snapshot shape.


## Delivered-record compaction with source acknowledgement

Delivered entries are now eligible for removal only after the original container state has been acknowledged as cleared.

- Each new break batch records its source world-state key and batch ID.
- The break handler persists all ItemStack snapshots first, then clears the source state, then persists a `sourceCleared` acknowledgement.
- If the source clear succeeds but acknowledgement persistence fails, the worker retries idempotently: it clears only when the saved source still carries the same batch ID. A missing source or a different newer batch is treated as already superseded and is not cleared.
- The worker marks all entries in that source batch acknowledged together. Only then can delivered entries be pruned.
- Legacy entries without source metadata remain compatible and are treated as already acknowledged for pruning.
- Uncertain entries are deliberately retained; they are not auto-spawned again. If they accumulate enough to fill the bounded journal, new batches fail closed.

This reduces ordinary delivered tombstone growth without weakening duplicate protection. It does not remove the separate need for in-game validation of dynamic-property persistence and block-break ordering.


## Follow-up safety correction

The first source-acknowledgement integration exposed two edge cases during CI review: the enqueue helpers were not carrying source metadata into newly created records, and the worker could consider a queued record before its source-clear acknowledgement had persisted. Both are corrected:

- Single and batch enqueue preserve `sourceKey`, `batchId`, and `sourceCleared`.
- Pending records whose source is not acknowledged clear are excluded from spawning.
- Delivered records are auto-compacted only when `sourceCleared === true`; legacy records without source metadata are retained by the worker rather than silently removed.
- Source-group keys use a structured pair rather than delimiter concatenation.

The regression tests cover metadata propagation, no-spawn-before-source-ack, and legacy delivered-record retention.


## Read-only recovery diagnostics

The service now exposes `summarizeDropRecoveryJournal(journal)`. It reports total/capacity, queued, attempting, delivered, uncertain, source-cleanup-pending, delivered-awaiting-source-ack, and manual-review counts. It validates the complete journal first and does not mutate or resolve any entry. In particular, `uncertain` entries remain manual-review cases and are never converted into automatic respawn instructions.
