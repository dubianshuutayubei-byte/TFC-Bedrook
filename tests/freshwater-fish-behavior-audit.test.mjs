import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FAUNA_SOCIAL_SPECIES } from "../packs/behavior_pack/scripts/core/fauna-social-service.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const coverage = JSON.parse(readFileSync(join(root, "packs/behavior_pack/data/fauna-runtime-coverage.json"), "utf8"));
const runtime = readFileSync(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");

test("freshwater fish audit distinguishes official TFC behaviors from Bedrock approximations", () => {
  const audit = coverage.freshwaterFishBehaviorAudit;
  assert.ok(audit, "freshwater fish behavior audit must be recorded");
  assert.match(audit.source, /TerraFirmaCraft 1\.21\.1-4\.2\.16/);
  for (const behavior of ["TFC fish movement controller", "fishing-bobber hooked response", "player-avoidance goal", "bucket pickup", "water-only spawn placement"]) {
    assert.ok(audit.sourceBehaviors.includes(behavior), "missing official behavior: " + behavior);
  }
  assert.equal(audit.bedrockStatus.player_avoidance, "avoid_mob_type_player_8_blocks_approximation");
  assert.equal(audit.bedrockStatus.stationary_player_exemption, "not_implemented");
  assert.equal(audit.bedrockStatus.sneaking_player_exemption_outside_water, "not_implemented");
  assert.equal(audit.bedrockStatus.custom_fish_movement_controller, "approximated_with_native_swim_float_wander_not_exact");
  assert.equal(audit.bedrockStatus.fishing_bobber_response, "not_implemented");
  assert.equal(audit.canonicality.schooling_ai, "inherited_from_vanilla_Salmon_AbstractSchoolingFish; minecraft_flocking_is_the_Bedrock_approximation");
});

test("freshwater fish preserve inherited Salmon schooling without generic social impulses", () => {
  const fish = coverage.runtimeTrackedSpecies.filter(id => /^(bluegill|crappie|lake_trout|largemouth_bass|rainbow_trout|salmon|smallmouth_bass|northern_pike|burbot|arctic_char|muksun|tilapia|spotted_gudgeon|peacock_bass|pacu|red_piranha)$/.test(id));
  assert.equal(fish.length, 16);
  for (const id of fish) {
    assert.equal(FAUNA_SOCIAL_SPECIES.includes(id), false, id + " must not inherit generic social impulse AI");
    const entity = JSON.parse(readFileSync(join(root, "packs/behavior_pack/entities", id + ".json"), "utf8"))["minecraft:entity"];
    assert.ok(entity.components["minecraft:flocking"], id + " must approximate inherited vanilla Salmon schooling");
  }
});


test("all 16 official freshwater fish are registered in the animal runtime", () => {
  const catalog = JSON.parse(readFileSync(join(root, "packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json"), "utf8"));
  assert.equal(catalog.entries.length, 16);
  for (const profile of catalog.entries) {
    const escapedId = profile.id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const entry = new RegExp('"tfc:' + escapedId + '"\\s*:\\s*\\{[^}]*["\\\\]?speciesId["\\\\]?\\s*:\\s*["\\\\]?'+ escapedId + '["\\\\]?[^}]*["\\\\]?kind["\\\\]?\\s*:\\s*["\\\\]?aquatic["\\\\]?');
    assert.match(runtime, entry, profile.id + " must be tracked by animalTick and natural habitat validation");
  }
});
