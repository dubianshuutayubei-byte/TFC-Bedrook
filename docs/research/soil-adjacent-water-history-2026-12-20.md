# Adjacent-water soil history — 2026-12-20

## Change

Soil state now stores a tri-state adjacent-water observation:

- `true`: adjacent water was found during the last successful scan.
- `false`: the scan completed and no adjacent water was found.
- `null`: the observation is unknown (legacy save, or one or more neighboring chunk reads were unavailable).

The state also stores `nearbyWaterObservedGameTick`.

## Runtime semantics

- The first soil tick scans adjacent water and persists the observation alongside the initial soil clock. It does not simulate historical water effects.
- On later ticks, only the observation whose timestamp matches the previous soil update tick is used for that elapsed interval.
- The current scan is saved for the next interval; it is never retroactively applied to the interval that just elapsed.
- If any neighbor read is unavailable or throws, the new observation becomes unknown rather than falsely recording "no water".
- If the scan finds water, the result is already definitive and the scan may stop early.
- Duplicate callbacks return before neighborhood scans.
- A failed soil-state write retains the prior persisted clock and prior water observation, so a retry does not advance history.
- Legacy saves without water observation metadata use the conservative no-adjacent-water evaporation baseline for their first elapsed interval, then begin recording observations.

## Remaining approximation

This is a sample-and-hold model: the last successful observation is assumed to represent the interval until the next soil tick. Bedrock does not provide a complete historical record of natural fluid flow or all block changes while a chunk is unloaded. Mid-interval water placement/removal and fluid propagation therefore cannot be reconstructed exactly. This change prevents the previous, less defensible behavior of applying the *current* water state to the entire elapsed offline interval; it does not claim exact fluid history.

## Validation

- Unit tests cover true/false/unknown state normalization and observation timestamps.
- Runtime integration tests cover first observation, duplicate callback avoidance, timestamp matching, sample-and-hold use, and chunk-read uncertainty.
- CI and CodeQL status must be checked for the latest commit.
- No iPad/Switch/Realm in-game verification has been performed.
