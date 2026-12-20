# Container break recovery limits audit — 2026-12-20

## Scope

Audit the break callbacks for barrels and large vessels, their persistent batch journal, tagged item drops, and the relationship between a successful spawn and clearing the saved container slot.

## Verified implementation

- Barrels and large vessels register custom-component `onBreak` callbacks that invoke their respective content-drop handlers.
- `dropBatchId` persists a batch identifier before the first item spawn.
- Each item is spawned with a batch/slot token tag through `spawnRecoverableDrop`.
- The saved slot is cleared only after the spawn helper reports success.
- If the nearby-entity query throws, `hasRecoverableDrop` returns `null` and `spawnRecoverableDrop` refuses to spawn.
- Food freshness and barrel-treatment lore are rebuilt onto the dropped ItemStack.
- Large-vessel slot state is written after each successful spawn; barrel item/output/fluid state is similarly cleared after each successful spawn.

## Important limitation: not an atomic transaction

The Bedrock world dynamic-property write and item-entity spawn/tag operations are separate operations. They cannot be committed atomically as one transaction.

Consequences:
1. If an item is spawned and tagged but the subsequent saved-state write fails, the journal still contains the old slot. A later retry can recognize the tagged entity only while it remains discoverable by the current six-block entity query.
2. If that entity moves outside the query radius before retry, a retry may spawn a duplicate.
3. If the entity is picked up before a retry while the old slot remains persisted, a retry may also duplicate the item.
4. If a break handler returns early because a query or state write failed, there is no dedicated persistent worker in the current runtime that replays the remaining break journal after the block is gone. The saved journal therefore records recovery information but does not, by itself, guarantee automatic recovery.
5. If tagging a newly spawned entity fails, the helper attempts to remove that entity and returns failure. If removal also fails, the result requires in-game validation.

## Safety assessment

The current implementation is fail-closed when entity lookup is unavailable and avoids clearing a slot before a successful tagged spawn. This favors avoiding silent item loss in ordinary successful paths, but it is not an exactly-once delivery guarantee under server interruption, failed persistence, entity movement, or early pickup.

Do not describe this mechanism as fully crash-proof or exactly-once.

## Follow-up work

- Add a persistent world-level pending-drop queue if automatic retries after the block is gone are required.
- Keep each pending record keyed by dimension, block coordinates, batch ID, and slot token.
- Retry only when the entity query can be completed; preserve fail-closed behavior on query errors.
- Consider a larger bounded reconciliation radius or another durable identity mechanism, balancing entity-query cost.
- In-game validation is required for custom-component break timing, entity tag persistence, item pickup timing, world reloads, and dynamic-property write failures.

## Validation boundary

Static source and CI tests can verify call ordering and failure branches. They cannot simulate Bedrock server crashes, actual world persistence, entity movement, or player pickup races. Those remain in-game tests.
