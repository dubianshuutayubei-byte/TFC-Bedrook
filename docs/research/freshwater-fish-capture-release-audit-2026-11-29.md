# Freshwater fish capture, release and ecology audit

Baseline: TerraFirmaCraft Java 1.21.1-4.2.16 (v4.2.16), shared freshwater fish behavior audited from `Fish.java` and `FreshwaterFish.java`.

## Current Bedrock implementation

- All 16 official freshwater fish now have custom Bedrock entities with `minecraft:bucketable`, water breathing, swim movement and swim navigation. The engine-provided bucket interaction is the capture/release path; no duplicate scripted bucket system is added.
- Official salmon is registered as `tfc:salmon`. Bedrook now has a TFC-specific salmon Entity, client registration using the vanilla salmon geometry/texture as the visual base, and a coarse underwater spawn rule. The vanilla `minecraft:salmon` adapter remains separately available for base-game salmon.
- All 16 custom freshwater fish have underwater spawn rules in the `water_animal` population.
- The official 16-species Java freshwater-fish inventory remains the source-of-truth list.
- Existing fauna ecology data includes fish prey for the audited aquatic/semi-aquatic predators.

## Verification boundary

Automated checks can confirm all 16 custom entity components, spawn-rule registration and prey identifiers. They cannot prove that the vanilla salmon geometry and texture references resolve correctly for the custom `tfc:salmon` client entity on a live device. They cannot prove that Bedrock actually captures and places every custom entity correctly on a live device, nor that custom names or any future individual fish attributes survive the bucket round-trip. That remains an in-game test requirement.

No species-specific fish bucket items or scripted inventory mutation are introduced: native bucketable behavior avoids a second, competing capture system. No fish size, sex, breeding or population-recovery behavior is claimed unless supported by the pinned Java source and separately implemented.

## Validation

Run `npm test` / the repository's GitHub Actions workflow. The dedicated test file is `tests/freshwater-fish-capture-release.test.mjs`.


## Salmon source confirmation

- `Fish.java` includes `SALMON` in the official freshwater-fish enum.
- `FreshwaterFish.java` is the shared base class for every entry, including salmon.
- `BuiltinEntityTags.java` references `TFCEntities.FRESHWATER_FISH.get(Fish.SALMON).get()`, confirming that the official salmon is a TFC-registered entity.
- `TFCSalmonRenderer.java` extends Minecraft's `SalmonRenderer`, and `Fish.SALMON.makeSound()` uses vanilla salmon sound events. This explains the visual/audio reuse but does not make `minecraft:salmon` equivalent to `tfc:salmon`.
