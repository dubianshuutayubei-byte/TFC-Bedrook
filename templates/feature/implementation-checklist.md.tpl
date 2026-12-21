# <Feature> implementation checklist

- [ ] Confirm the official TFC 1.21.x behavior and record its source.
- [ ] Search for existing IDs, profiles, registries, services, and runtime handlers.
- [ ] Replace the sample state in the service with normalized domain state.
- [ ] Add boundary, invalid-input, and regression tests.
- [ ] Add a runtime integration test if Bedrock APIs are involved.
- [ ] Update the canonical data and its mirrored/generated representation together.
- [ ] Check item/block/entity/recipe/texture/translation references.
- [ ] Run `npm run verify` and inspect the full diff.
- [ ] Build the pack at an integration milestone.
- [ ] Record whether Bedrock 26.60 in-game testing was actually performed.
