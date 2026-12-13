# CurseForge reference add-on audit (2026-12-13)

This document records a structural review of the three user-supplied Bedrock add-ons. They are reference material only; no code, textures, geometry, sounds, or other assets are copied into TFC-Bedrook.

## Reviewed archives

| Archive | BP script files | JSON files | Script API dependencies |
|---|---:|---:|---|
| Farmstead Legacy Cows 1.16.60 | 13 | 668 | `@minecraft/server` 1.16.0; `@minecraft/server-ui` 1.3.0 |
| AvianLife 1.0.98 | 25 | 726 | `@minecraft/server` 1.17.0; `@minecraft/server-ui` 1.3.0 |
| Farm & Feast 1.0.1 | 7 | 128 | `@minecraft/server` 2.7.0; `@minecraft/server-ui` 2.0.0 |

All three archives opened as ZIP containers. All manifest JSON files and packaged JSON/JavaScript files passed parsing/syntax checks in the archive inspection. This is not an in-game Bedrock compatibility test.

## Structural observations

### Farmstead Legacy Cows

The behavior pack separates its systems into focused scripts:
- `troughs.js`, `feeding.js`: feeding and trough interactions.
- `comfort.js`: comfort-related processing.
- `birth.js`, `nursing.js`, `milk.js`: birth, nursing, and milk handling.
- `following.js`, `fences.js`, `barn.js`: animal movement and husbandry infrastructure.
- `main.js`: central integration.

TFC-Bedrook already has species-specific adult ages, gestation durations, breeding-use limits, product cooldowns, and a shared animal lifecycle service. The reference is useful for auditing separation of feeding, nursing, and product handling, but its additional breed/genetic/comfort features are not automatically TFC requirements.

### AvianLife

The behavior pack separates:
- `lifecycle.js`, `embryo.js`, `registry.js`: lifecycle and egg/embryo registration.
- `devices.js`, `roost.js`, `aviary.js`: husbandry devices and housing.
- `genetics.js`, `duckgen.js`: genetic systems.
- `care.js`, `disease.js`, `flock.js`: care, disease, and flock systems.
- `worldlife.js`, `spawner.js`: world population/spawning.

TFC-Bedrook already has an official-lifecycle adapter for chicken, duck, and quail, plus a persistent nest-box service that tracks egg identity, fertilization, incubation progress, and hatch-ready eggs. Future work should strengthen the existing TFC flow and its registration/runtime tests rather than import a separate genetic, disease, or device progression system.

### Farm & Feast

The behavior pack separates `farm.js`, `kitchen.js`, `book.js`, `market.js`, and `config.js`. Its declared Script API versions are substantially newer than the other two reference archives. TFC-Bedrook currently declares `@minecraft/server` 2.11.0 and `@minecraft/server-ui` 2.3.0, so the archives' API versions must not be treated as interchangeable compatibility guarantees.

TFC-Bedrook already has dedicated crop profiles, climate/season services, food profiles, freshness/decay handling, and station recipe services. The useful comparison is the separation of farming, cooking, and handbook concerns; no unrelated market or progression system is added by this audit.

## Integration rules

1. Preserve official TFC 1.21.x behavior as the source of truth.
2. Treat these archives as architectural/UX references, not canonical TFC specification.
3. Do not copy source code or assets unless a compatible license and permission are explicitly verified.
4. Keep the current Bedrock Script API dependency set authoritative; adapt old/new reference patterns rather than lowering TFC dependencies.
5. Distinguish static JSON/JavaScript validation from actual Minecraft 26.60 runtime testing.
