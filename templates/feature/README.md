# Feature scaffold

Generate a four-file starter set from the repository root:

```sh
npm run scaffold:feature -- --name soil-cycle
```

For agriculture, add a domain profile draft:

```sh
npm run scaffold:feature -- --name wheat --kind crop
npm run scaffold:feature -- --name bone-meal --kind fertilizer
npm run scaffold:feature -- --name red-apple --kind fruit
```

The generator creates the four common files:

1. `packs/behavior_pack/scripts/core/<feature>-service.mjs` — pure game logic starter.
2. `tests/<feature>-service.test.mjs` — unit-test starter.
3. `tests/<feature>-runtime-integration.test.mjs` — explicit TODO for Bedrock runtime wiring.
4. `docs/development/generated/<feature>-checklist.md` — implementation and verification checklist.

Agriculture kinds additionally create a parseable JSON draft in `docs/development/generated/`. Crop, fertilizer, and fruit drafts intentionally contain null or TODO values. They are not runtime data and must not be copied into the pack unchanged. Fill them only from verified TFC 1.21.x references, validate against the canonical data shape, and update mirrored runtime profiles and reference tests together.

Use lowercase kebab-case names. The generator refuses to overwrite existing files and writes no gameplay registrations or runtime handlers automatically. That is intentional: generated scaffolding must be connected to the project's existing registries and canonical data instead of creating duplicate systems.

After generation, replace sample logic and TODOs, inspect references, and run `npm run verify`. A passing Node.js test suite does not replace Bedrock 26.60 in-game validation.
