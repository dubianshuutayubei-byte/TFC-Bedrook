# Feature scaffold

1. Copy `service.mjs.tpl` to `packs/behavior_pack/scripts/core/<feature>-service.mjs`.
2. Copy `service.test.mjs.tpl` to `tests/<feature>-service.test.mjs`.
3. Replace `<feature>` and `<Feature>` consistently.
4. Replace the sample progress state with the actual domain model.
5. Add runtime integration only when the feature needs world/entity/block access.
6. Follow `docs/development/FEATURE_TEMPLATE_JA.md`.

The files in this folder are starter templates, not shipped gameplay content.
