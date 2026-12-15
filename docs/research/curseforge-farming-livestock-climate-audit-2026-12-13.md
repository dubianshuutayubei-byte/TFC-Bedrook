# CurseForge farming / livestock / climate reference audit (2026-12-13)

## Purpose and limits

This audit records the three user-supplied CurseForge Bedrock add-ons as **design references** for TFC-Bedrook. They are not TFC implementations and must not be treated as authoritative TFC rules.

All three projects were listed with restrictive / All Rights Reserved licensing. Do not copy their source code, textures, models, sounds, or other assets into TFC-Bedrook without explicit permission from the relevant rights holder. The notes below describe observed package structure and behavior only.

No add-on was installed into a Minecraft world and no Bedrock 26.60 in-game test was performed. Static inspection is not proof of runtime compatibility.

## Package inventory and compatibility observations

| Reference | Package contents | Manifest / Script API observations | Compatibility assessment |
|---|---|---|---|
| Farmer's Toolkit 3.0.1 | Outer .mcaddon contains separate BP and RP .mcpack archives; BP has 40 entries and RP has 56. | BP min_engine_version 1.26.50; @minecraft/server 1.19.0; @minecraft/server-ui 1.3.0. Script entry: scripts/main.js. RP declares PBR capability. | Version metadata is aligned with the 1.26.50-era engine family, but must still be tested on the project's exact Bedrock 26.60 target. |
| Peternakan 1.0.0 | BP + RP; 35 total entries; readable BP script at scripts/main.js. | min_engine_version 1.21.0; @minecraft/server 1.17.0; @minecraft/server-ui 1.3.0. | Uses an older Script API dependency than the other two. Treat as a behavioral reference only; do not assume 26.60 compatibility. |
| Temperature & Hydration 1.2.0 | BP + RP; 109 entries; separate temperature, HUD, sustenance, and block scripts. | min_engine_version 1.26.50; @minecraft/server 2.10.0. | Closest API-era match for current climate work, but still requires exact-version in-game validation. |

## 1. Peternakan — livestock lifecycle reference

Observed behavior in the supplied BP script:

- Assigns male/female tags to supported animals and stores per-animal state in dynamic properties.
- Tracks elapsed time for hunger, thirst, age, and breeding cooldowns.
- Uses feeding and water troughs; nearby trough contents can satisfy animal needs.
- Female animals can become pregnant when fed, hydrated, and near a male; the script tracks pregnancy and spawns offspring.
- Baby animals are held in the baby state until the configured growth duration is reached.
- Chicken nests require a nearby adult female chicken for incubation; an incubator block provides a separate hatch path.
- Nest/incubator state is stored in a world dynamic-property JSON database keyed by dimension and block coordinates.
- A single 100-tick interval scans supported entity types in all three dimensions, then processes nest/incubator records.

Important limitations and risks:

- The reference covers a limited vanilla livestock set, not TFC's complete 63-species fauna roster.
- Its starvation/death schedule and pregnancy timing are this add-on's own game rules, not official TFC values.
- Repeated full-dimension entity scans every 100 ticks can become expensive as animal counts rise.
- The block database is position-keyed; stale entries and block replacement need careful cleanup.
- It uses an older declared Script API dependency. API compatibility must be checked before considering any equivalent Bedrock implementation.

TFC-Bedrook application:

- Use it to compare the *state model* for hunger/thirst, age, pregnancy, incubation, and feeding stations.
- Keep TFC's official species profiles, habitat/climate requirements, breeding rules, and product yields as the source of truth.
- Prefer bounded or event-driven processing and durable transaction/recovery records over a global all-dimensions scan.
- Do not replace the existing TFC nest-box/egg transaction logic with this add-on's simpler model. Existing TFC work already includes duplicate egg/hatch protection and should be extended through regression tests.

## 2. Farmer's Toolkit — farming tools and animal handling reference

Observed BP content includes custom definitions for a shepherd's crook, sickle, watering can, filled watering can, capture crate, fish trap, rabbit trap, and farmer's hat, alongside vanilla-animal entity definitions and recipes.

Observed script behavior:

- The sickle intercepts vanilla wheat block breaking, checks the mature growth state, applies a short per-block cooldown, drops wheat, damages the tool, and resets the crop to an earlier growth stage.
- The farmer's hat applies short-duration movement/mining effects on a 20-tick interval while equipped.
- The watering-can component switches between empty and filled item states through interaction logic.
- The capture crate stores selected entity metadata in item dynamic properties before the entity is removed; it has explicit entity allowlists and ownership checks for tamed entities.
- Rabbit and fish traps are registered as custom block components and use block interaction/event logic.

Important limitations and risks:

- The sickle behavior inspected is specifically tied to vanilla wheat and its growth state; it is not a general TFC crop-harvest implementation.
- The watering-can state transition alone does not establish TFC soil moisture, irrigation distribution, rainfall, or seasonal crop growth.
- Entity capture/removal is a high-risk transaction boundary. A TFC implementation must prevent entity loss if item state, inventory delivery, or world save fails.
- The package includes custom vanilla entity definitions; these are not a substitute for TFC animal AI or spawn ecology.

TFC-Bedrook application:

- Use the sickle as a UX reference for area/tool-based harvest, but route all yields through TFC crop profiles, maturity, seed return, and tool durability rules.
- Use the watering can as an interaction/UI reference only; keep water balance in the existing agriculture/climate services.
- Treat capture crates and traps as optional later features, not a prerequisite for completing the current agriculture milestone.
- Preserve TFC's item/entity transaction safeguards and add interruption tests before enabling any entity storage mechanic.

## 3. Temperature & Hydration — climate and survival reference

Observed package organization separates block/thermoregulator behavior, environmental temperature calculation, HUD display, and hydration/sustenance logic.

Observed script behavior:

- The temperature system samples each survival/adventure player every 20 ticks.
- Environment detection reads the player's dimension, biome, weather, time of day, nearby blocks, and nearby thermoregulator state.
- Temperature is represented through scoreboard objectives and changes according to environmental conditions.
- Extreme temperature bands apply effects and periodic damage.
- Hydration/sustenance logic includes thirst tracking, bottle interactions, and cooldown maps.
- The HUD is updated separately from the environment calculation.

Important limitations and risks:

- This is a survival-temperature model, not TFC's complete climate model.
- Biome keyword matching and scoreboard state should not replace TFC's temperature/rainfall/climate profiles.
- Per-player nearby-block scans every second can create measurable cost when many players are online.
- Extreme-temperature damage/effects should not be copied as balancing defaults.

TFC-Bedrook application:

- Use the separation of environment sampling, state calculation, and HUD presentation as an architectural reference.
- Reuse TFC's own climate service and official climate data as the source of truth.
- Cache or stagger expensive environmental queries and measure cost under multiplayer load.
- Keep hydration/temperature optional until their TFC rules and player-facing explanations are fully specified.

## Recommended integration order

1. **Livestock lifecycle audit:** compare current TFC animal state transitions against official TFC rules; retain existing at-most-once birth, egg, and wool recovery protections.
2. **Agriculture tool audit:** check whether current TFC crop harvesting and watering interactions cover the intended crops without relying on vanilla wheat-specific behavior.
3. **Climate integration audit:** compare TFC climate data and agriculture moisture/temperature dependencies; only then consider player temperature/hydration.
4. **Traps and animal transport:** defer until core animal persistence and item/entity transaction safety are complete.

## Verification checklist

- [ ] Run package manifest and JSON validation against Bedrock 26.60.
- [ ] Verify every Script API symbol against the project's pinned type definitions.
- [ ] Test save/reload persistence for entity and block state.
- [ ] Test player leave/rejoin and dimension transfer during active lifecycle processing.
- [ ] Test item delivery failure and entity spawn failure without duplicating or losing products/animals.
- [ ] Measure tick cost with representative animal counts and multiple players.
- [ ] Perform in-game tests on Bedrock 26.60 before marking any feature complete.

## Source package names

- `farmers-toolkit-3.0.1.mcaddon`
- `Mod_Peternakan-2.mcaddon`
- `Temperature_Hydration.mcaddon`

This document records static inspection of the user-supplied packages on 2026-12-13. It does not grant reuse permission and does not certify compatibility.
