# Soil offline weather catch-up gap — 2026-12-20

## Finding

The soil hydration runtime stores a monotonic in-game tick clock per farmland block. When a block is updated after a long unloaded interval, `soilTick` computes the full elapsed duration and applies the weather value currently held in the transient `WEATHER_BY_DIMENSION` map to that entire interval.

Relevant runtime flow:
- `weatherChange` updates `WEATHER_BY_DIMENSION` with the latest weather for a dimension.
- `soilTick` reads that current weather value (defaulting to clear).
- `getRainfallMm(weather, 0.8 * elapsedHours * seasonalRainfallFactor, soil.rainfallMultiplier)` applies it over the full elapsed interval.

## Impact

If the weather changed while a farmland block was unloaded, the runtime cannot reconstruct the historical rain/clear intervals from the current map value. For example, a currently rainy dimension can cause the full unloaded interval to be treated as rainy even if most of it was clear, and the reverse can undercount rain.

The seasonal rainfall factor is integrated over the elapsed interval, but the weather category itself is not historically integrated.

## Why this is not patched in this change

A correct fix needs a durable, dimension-level weather history or an explicit climate-average precipitation model. Simply capping elapsed time, forcing clear weather, or using the latest weather for a short fixed duration would change gameplay arbitrarily and could make hydration depend on chunk load timing.

The existing runtime also uses a transient in-memory weather map. Before implementing a persistent weather ledger, the project needs to verify supported Bedrock dynamic-property registration and define bounded history, world reload recovery, dimension isolation, and idempotent integration rules.

## Current safe behavior

- Soil clocks never move backwards.
- Duplicate callbacks with no elapsed in-game time do not rewrite soil.
- First soil tick initializes the clock without simulating historical weather.
- Failed soil persistence does not advance the saved clock.
- Seasonal rainfall factor is integrated over elapsed time.
- Historical weather category during unloaded intervals remains approximate.

## Required follow-up

Design a bounded, persistent per-dimension weather ledger with timestamps and a deterministic integration function. Add tests for multiple weather transitions, world reload, missing/corrupt ledger data, long gaps, and idempotent replay before wiring it into runtime.

No climate profile or gameplay balance values were changed by this audit.
