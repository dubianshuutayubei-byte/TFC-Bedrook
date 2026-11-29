import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FAUNA_SOCIAL_SPECIES } from "../packs/behavior_pack/scripts/core/fauna-social-service.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const coverage = JSON.parse(readFileSync(join(root, "packs/behavior_pack/data/fauna-runtime-coverage.json"), "utf8"));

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
  assert.equal(audit.bedrockStatus.custom_fish_movement_controller, "not_implemented");
  assert.equal(audit.bedrockStatus.fishing_bobber_response, "not_implemented");
  assert.equal(audit.canonicality.schooling_ai, "not_present_in_reviewed_shared_fish_classes; do_not_add_as_tfc_parity");
});

test("freshwater fish are not silently assigned the non-canonical generic schooling behavior", () => {
  const fish = coverage.runtimeTrackedSpecies.filter(id => /^(bluegill|crappie|lake_trout|largemouth_bass|rainbow_trout|salmon|smallmouth_bass|northern_pike|burbot|arctic_char|muksun|tilapia|spotted_gudgeon|peacock_bass|pacu|red_piranha)$/.test(id));
  assert.equal(fish.length, 16);
  for (const id of fish) assert.equal(FAUNA_SOCIAL_SPECIES.includes(id), false, id + " must not inherit generic schooling AI");
});
