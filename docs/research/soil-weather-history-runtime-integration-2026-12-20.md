# Soil weather-history runtime integration — 2026-12-20

## Scope

This change connects the previously isolated weather-history service to Bedrock runtime soil hydration. It does not claim complete offline soil simulation.

## Runtime behavior

- World dynamic property: `tfc:soil_weather_history`.
- The persisted JSON ledger is schema-versioned, accepts only the three vanilla dimensions (`overworld`, `nether`, `the_end`), and keeps at most 128 transitions per dimension.
- Serialization rejects values above 30,000 characters, below Bedrock's documented 32,767-byte string-property ceiling.
- On gameplay initialization, the runtime attempts to load and validate the saved ledger.
- For dimensions without a saved stream, the runtime feature-detects `Dimension.getWeather()` and calls it inside try/catch. This API is pre-release; if it is unavailable or throws, no fabricated baseline is created.
- `world.afterEvents.weatherChange` records timestamped transitions using the in-world game clock (`world.getDay() * 24000 + world.getTimeOfDay()`).
- Every transition attempts to persist the bounded ledger. If a write fails, the updated in-memory ledger is retained so a later successful write can include the intervening transitions.
- If the stored value is malformed or has an unexpected type, the runtime preserves it and blocks overwriting it automatically.

## Soil rainfall integration

- `soilTick` integrates only weather intervals present in the saved ledger.
- Rain and thunder segments receive the existing rainfall scale, regional rainfall multiplier, and TFC 96-day seasonal rainfall average (including hemisphere phase).
- Time before the ledger's coverage start is explicitly unknown and contributes zero rainfall; it is not guessed to have been clear or rainy.
- Non-vanilla/custom dimensions skip this weather-ledger rainfall path safely.
- The soil clock advances only after the soil state write succeeds, preserving the existing retry behavior.

## Known limitations

1. `Dimension.getWeather()` is documented as pre-release and may change or be removed. The runtime feature-detects it and falls back to unknown coverage rather than inventing a weather state.
2. The historical state of nearby water blocks is not tracked. The existing soil tick still samples current nearby water and applies its irrigation/evaporation approximation across the elapsed interval. This remains a known offline-history gap and must not be described as exact.
3. Existing worlds begin weather-history coverage at the first successful initial weather read or first recorded transition. Earlier weather history cannot be reconstructed.
4. No in-game iPad/Switch/Realm verification has been performed by this code change. CI checks validate source tests, compatibility, and package builds only.

## References

- Microsoft Learn, Bedrock Script API `Dimension.getWeather()`: https://learn.microsoft.com/minecraft/creator/scriptapi/minecraft/server/Dimension?view=minecraft-bedrock-stable
- Minecraft Bedrock 1.20.40 update notes, dynamic-property string length: https://www.minecraft.net/en-us/article/1-20-40-update-available-bedrock

## Status

Runtime integration and source-level tests are implemented. CI and CodeQL results for the latest commit must be checked before marking this unit verified. Terrain generation remains deferred.
