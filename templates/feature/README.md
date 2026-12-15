# Feature scaffold

Generate a four-file starter set from the repository root:

```sh
npm run scaffold:feature -- --name soil-cycle
```

The generator creates:

1. `packs/behavior_pack/scripts/core/<feature>-service.mjs` — pure game logic starter.
2. `tests/<feature>-service.test.mjs` — unit-test starter.
3. `tests/<feature>-runtime-integration.test.mjs` — explicit TODO for Bedrock runtime wiring.
4. `docs/development/generated/<feature>-checklist.md` — implementation and verification checklist.

Use lowercase kebab-case names. The generator refuses to overwrite existing files and writes no gameplay registrations or runtime handlers automatically. That is intentional: generated scaffolding must be connected to the project's existing registries and canonical data instead of creating duplicate systems.

After generation, replace sample logic and TODOs, inspect references, and run `npm run verify`. A passing Node.js test suite does not replace Bedrock 26.60 in-game validation.
