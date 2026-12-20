# Fixed berry habitat evaluation service — 2026-12-20

## Implemented

Added `fixed-berry-habitat-service.mjs` as a pure evaluator for the official TFC fixed-berry regional constraints already recorded in `wild-fixed-berry-worldgen-reference.json`.

Inputs:
- `temperatureC`: regional annual mean temperature in °C.
- `averageGroundwater`: TFC-style regional groundwater value, not current soil hydration.
- `forestDensity`: TFC forest-density score.

Results:
- `suitable`: all three inputs are known and inside the inclusive species ranges.
- `unsuitable`: at least one known input is outside its species range.
- `unknown`: no known input fails, but at least one required input is missing or non-finite.

A known failing condition takes precedence over missing inputs. The evaluator does not infer groundwater from biome downfall, rainfall estimates, adjacent water, or normalized soil hydration. It also does not infer forest density from a biome name.

## Integration boundary

This is a tested data-layer component only. It is not wired into Feature Rules or runtime natural generation. Bedrock Feature Rules cannot consume this JavaScript result directly, and the project does not yet have trustworthy world-generation inputs for all three values. The existing region-environment prototype requires explicit geographic context and starting groundwater, and it is not connected to Bedrock chunk generation.

The next dependency is a world-region/climate source that can supply a stable regional climate and forest-density sample. Until then, existing Feature Rules remain candidate-biome approximations.

## Validation

Tests cover every species' inclusive temperature/groundwater/forest boundaries, just-outside rejection, missing/non-finite inputs, and known failure precedence. Passing these tests validates the pure evaluator, not in-game world generation.
