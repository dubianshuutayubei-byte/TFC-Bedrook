# Freshwater fish capture, release and ecology audit

Baseline: TerraFirmaCraft Java 1.21.1-4.2.16 (v4.2.16), shared freshwater fish behavior audited from `Fish.java` and `FreshwaterFish.java`.

## Current Bedrock implementation

- All 16 official freshwater fish now have custom Bedrock entities with `minecraft:bucketable`, water breathing, swim movement and swim navigation. The engine-provided bucket interaction is the capture/release path; no duplicate scripted bucket system is added.
- Official salmon is registered as `tfc:salmon`. Bedrook now has a TFC-specific salmon Entity, client registration using the shared rainbow-trout archetype geometry and TFC fauna atlas as a temporary visual placeholder, and a coarse underwater spawn rule. The vanilla `minecraft:salmon` adapter remains separately available for base-game salmon.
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


## Inherited Salmon AI and remaining movement/fishing parity

- Source review of `FreshwaterFish.java` confirms that every official TFC freshwater fish extends Minecraft's `Salmon` class and calls `super.registerGoals()`. Therefore the inherited Salmon goal set, including its schooling behavior, is part of the shared baseline. All 16 Bedrock fish now carry the native `minecraft:flocking` approximation with the shared underwater flock limits; the earlier partial per-species omission was corrected.
- `FreshwaterFish.java` then adds `GetHookedGoal` and replaces the inherited avoid goal with `TFCAvoidEntityGoal`. Bedrock fish use `minecraft:behavior.avoid_mob_type` for players within 8 blocks, with speed multipliers on the behavior component. The source's conditional rules (ignore stationary/sneaking players on land and stop avoiding while hooked) are not represented by this generic Bedrock component.
- `TFCFishMoveControl.java` adds a small upward buoyancy impulse while submerged and steers in all three axes toward navigation targets. Bedrock currently uses native swim movement/navigation and aquatic wandering; this is a functional approximation, not an exact port of the Java move controller.
- `GetHookedGoal.java` searches for TFC fishing hooks with matching small/large bait, navigates toward the hook, attaches the fish, plays a splash and may consume bait. Bedrook does not yet contain the corresponding TFC bait/fishing-hook entity workflow, so this behavior is explicitly not implemented. Vanilla fishing rod behavior must not be claimed as equivalent.
- The 16 fish share a common TFC base class, so flocking, avoidance, movement and hooked-goal source findings apply to all species unless the pinned source establishes an override.

## Current visual and runtime caveats

- The `tfc:salmon` client entity currently points to the rainbow-trout archetype geometry and shared TFC fauna atlas as a temporary placeholder. This is not a species-authentic salmon model or texture.
- Exact climate/season spawn placement, custom fish movement in live water, native flocking, bucket round-trip, and all fishing-hook interactions still require Bedrock in-game validation.
