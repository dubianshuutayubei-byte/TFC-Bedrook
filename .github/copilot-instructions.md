# TFC-Bedrook repository instructions

## Project constraints
- Target Minecraft Bedrock 26.60. The Java Edition TFC 1.21.1-4.2.16 Field Guide is the reference baseline; do not silently add TFC+ or unrelated features.
- Custom terrain/world generation is explicitly deferred until all non-terrain systems are stable.
- Prefer free, deterministic tooling. Do not add paid APIs, secrets, telemetry, or external services.
- Preserve existing saves and public identifiers unless a migration is designed and tested.

## Required workflow for every feature
1. Inspect existing services, registries, runtime wiring, data files, tests, and documentation before editing. Reuse existing implementations; do not create duplicate systems.
2. Record source evidence for factual game rules. Label inferred values as provisional.
3. Keep pure game logic in `packs/behavior_pack/scripts/core/*-service.mjs`; isolate Bedrock API calls in runtime integration.
4. Add tests for normal, boundary, missing, invalid, duplicate-event, and persistence cases as applicable.
5. Audit every changed identifier across JSON, scripts, textures, recipes, loot, translations, and tests.
6. Run focused tests first, then `npm run verify`. Build with `node tools/build-pack.mjs && npm run verify:build` at integration milestones.
7. Never claim Bedrock runtime success unless tested in Minecraft Bedrock 26.60. State clearly when only Node/CI checks ran.
8. Work on a dedicated branch. Never push directly to `main`, merge a PR, or remove tests without explicit user authorization.

## Safety and quality gates
- Do not invent Bedrock Script API members; check the pinned `@minecraft/server` dependency and existing API audit.
- Avoid per-tick full-world or all-entity scans. Reuse throttling and nearby-entity patterns.
- Do not make broad formatting or generated-data changes unrelated to the task.
- If requirements conflict or evidence is missing, stop and report the uncertainty rather than guessing.
- PR description must list scope, tests, build status, runtime status, and remaining risks.
