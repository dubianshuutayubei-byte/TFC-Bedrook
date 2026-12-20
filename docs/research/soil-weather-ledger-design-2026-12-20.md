# Soil weather ledger implementation design — 2026-12-20

## Confirmed Bedrock API surface

- The pack targets `@minecraft/server` 2.11.0.
- Current `World` documentation exposes `getDynamicProperty` and `setDynamicProperty` directly. The current design should not add the deprecated `worldInitialize/propertyRegistry` registration flow.
- `Dimension.getWeather()` exposes the current weather category. Official documentation marks it pre-release, so runtime use must be guarded with feature detection and try/catch, with a safe fallback if unavailable.
- `world.afterEvents.weatherChange` reports weather transitions.
- The soil clock is based on absolute in-world ticks: `world.getDay() * 24000 + world.getTimeOfDay()`. Ledger event timestamps must use the same clock, not `system.currentTick`.

## Proposed ledger shape

Persist one bounded JSON document in a world dynamic property, with schema version and one stream per normalized dimension. Each stream contains:
- a validated baseline weather and baseline game tick;
- ordered transition records `{ tick, weather }`;
- a coverage-start tick so the integrator can distinguish known history from unknown time;
- a schema version and monotonic write metadata.

Keep only a bounded window of transitions. When pruning, advance the baseline to the last removed transition and retain its tick/weather pair. Do not silently label uncovered time as rainy. For intervals before the recorded coverage, use an explicitly documented conservative fallback rather than extrapolating the newest weather backward.

At initialization, attempt `dimension.getWeather()` for supported dimensions (overworld, nether, the_end) and seed each stream at the current in-world tick. If unavailable, keep the stream marked unknown until the first weather event; do not invent a clear-weather baseline. On each weather event, append or replace a same-tick transition, validate dimension and weather, prune deterministically, and persist. If persistence fails, keep the prior durable ledger and log the failure.

## Soil integration requirements

- Integrate rainfall over weather segments intersecting the soil's saved tick interval.
- Integrate the existing seasonal rainfall factor over each segment, not once using a single latest weather category.
- Preserve the existing soil write invariant: only advance `lastUpdateGameTick` after the complete soil state is successfully persisted.
- Handle backward world time, duplicate events, same-tick events, corrupt JSON, unsupported dimensions, empty history, long gaps, and failed writes deterministically.
- Bound serialized size below the dynamic-property string limit with headroom; never let a long-lived world grow the ledger without limit.
- Add pure unit tests before runtime wiring: segment splitting, exact transition boundaries, multi-transition totals, pruning/baseline continuity, missing coverage, corrupt state, duplicate/same-tick events, and idempotent replay.

## Separate unresolved approximation: nearby water

The current soil update samples nearby water only at update time, then applies that current state across the entire elapsed interval (reduced evaporation and irrigation bonus). A weather ledger cannot reconstruct when water was added, removed, or changed while the farmland was unloaded. Do not apply the current water bonus to the full historical interval as if it were known. A later design must either track water-state transitions at relevant positions (potentially expensive) or explicitly use a conservative, documented approximation.

## Safety and scope

No runtime behavior is changed by this design note. Do not add a guessed weather history, arbitrary elapsed-time cap, or per-farmland event log. Keep terrain generation deferred. Actual Bedrock device testing is still required after implementation; repository tests and CI cannot prove in-game behavior.
