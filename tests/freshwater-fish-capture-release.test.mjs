import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { FAUNA_ECOLOGY, getFaunaPrey } from "../packs/behavior_pack/scripts/core/fauna-ecology-service.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (path) => JSON.parse(readFileSync(join(root, path), "utf8"));

test("all 16 official TFC freshwater fish have a Bedrock capture/release path", () => {
  const catalog = readJson("packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json");
  assert.equal(catalog.count, 16);
  assert.equal(catalog.entries.length, 16);

  for (const profile of catalog.entries) {
    const entity = readJson(`packs/behavior_pack/entities/${profile.id}.json` )["minecraft:entity"];
    const components = entity.components ?? {};
    assert.equal(entity.description.identifier, profile.identifier, profile.id + " must use its official TFC identifier");
    assert.deepEqual(components["minecraft:bucketable"], {}, profile.id + " must support bucket pickup");
    assert.ok(components["minecraft:movement.swim"], profile.id + " must swim");
    assert.ok(components["minecraft:navigation.swim"], profile.id + " must use swim navigation");
    assert.ok(components["minecraft:behavior.float"], profile.id + " must retain the native float approximation");
    assert.ok(components["minecraft:behavior.swim_wander"], profile.id + " must retain aquatic wandering");
    const flocking = components["minecraft:flocking"];
    assert.ok(flocking, profile.id + " must map inherited Salmon schooling");
    assert.equal(flocking.in_water, true);
    assert.equal(flocking.low_flock_limit, 4);
    assert.equal(flocking.high_flock_limit, 8);
    assert.equal(flocking.match_variants, false);
    assert.equal(components["minecraft:breathable"]?.breathes_water, true, profile.id + " must breathe water");
    assert.deepEqual(components["minecraft:collision_box"], {width:profile.width,height:profile.height}, profile.id + " collision dimensions must match official TFC Fish enum");
    assert.ok((components["minecraft:type_family"]?.family ?? []).includes("tfc_aquatic"));
    assert.ok(existsSync(join(root, "packs/resource_pack/entity", profile.id + ".entity.json")), profile.id + " must have a client entity");
    const family = components["minecraft:type_family"]?.family ?? [];
    assert.ok(family.includes("tfc_small_fish"), profile.id + " must be targetable by aquatic predators");
    assert.ok(family.includes("tfc_prey"), profile.id + " must be registered as prey");
    if (profile.id === "salmon") {
      const client = readJson("packs/resource_pack/entity/salmon.entity.json")["minecraft:client_entity"].description;
      assert.equal(client.identifier, "tfc:salmon");
      assert.equal(client.geometry.default, "geometry.tfc.fauna.salmon");
      assert.equal(client.textures.default, "textures/entity/tfc_fauna_atlas");
    }
  }
});

test("all 16 TFC freshwater fish spawn underwater as water animals", () => {
  const catalog = readJson("packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json");
  for (const profile of catalog.entries) {
    const rule = readJson(`packs/behavior_pack/spawn_rules/${profile.id}.json`)["minecraft:spawn_rules"];
    assert.equal(rule.description.identifier, profile.identifier);
    assert.equal(rule.description.population_control, "water_animal");
    assert.ok(rule.conditions.some(condition => Object.hasOwn(condition, "minecraft:spawns_underwater")),
      profile.id + " must spawn underwater");
  }
});

test("aquatic predator diets reference valid TFC freshwater fish identifiers", () => {
  const catalog = readJson("packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json");
  const fishIds = new Set(catalog.entries.map(entry => entry.id));
  const auditedFishPrey = [
    "bluegill", "crappie", "lake_trout", "largemouth_bass", "rainbow_trout",
    "smallmouth_bass", "northern_pike", "burbot", "arctic_char", "muksun",
    "tilapia", "spotted_gudgeon", "peacock_bass", "pacu", "red_piranha"
  ];
  for (const prey of auditedFishPrey) assert.ok(fishIds.has(prey), "missing official fish: " + prey);
  for (const predator of ["leopard_seal", "black_bear", "grizzly_bear", "polar_bear", "crocodile", "orca"]) {
    const fishPrey = getFaunaPrey(predator).filter(prey => fishIds.has(prey));
    for (const prey of fishPrey) assert.ok(fishIds.has(prey), predator + " has an unknown fish prey: " + prey);
  }
  assert.ok(getFaunaPrey("leopard_seal").includes("northern_pike"));
});

test("freshwater fish capture audit does not claim unverified entity-data retention", () => {
  const coverage = readJson("packs/behavior_pack/data/fauna-runtime-coverage.json");
  assert.match(coverage.caveat, /real in-game capture\/placement and individual data retention remain unverified/i);
});


test("custom freshwater fish use species-specific predator target families", () => {
  const catalog = readJson("packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json");
  for (const profile of catalog.entries) {
    const entity = readJson(`packs/behavior_pack/entities/${profile.id}.json` )["minecraft:entity"];
    assert.ok(entity.components["minecraft:type_family"].family.includes("tfc_prey"),
      profile.id + " must retain its prey ecology family for script-side predator logic");
    assert.ok(entity.components["minecraft:type_family"].family.includes("tfc_fauna_" + profile.id),
      profile.id + " must expose a species-specific target family");
  }
  const crocodile = readJson("packs/behavior_pack/entities/crocodile.json")["minecraft:entity"];
  const targets = crocodile.components["minecraft:behavior.nearest_attackable_target"].entity_types;
  const targetFamilies = targets.map(target => target.filters?.value);
  for (const profile of catalog.entries) {
    assert.ok(targetFamilies.includes("tfc_fauna_" + profile.id),
      "crocodile must target custom TFC prey " + profile.id);
  }
  assert.ok(targetFamilies.includes("fish"),
    "crocodile must target vanilla fish such as cod");
});


test("custom freshwater fish use the TFC player-avoidance target and range", () => {
  const catalog = readJson("packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json");
  for (const profile of catalog.entries) {
    const components = readJson(`packs/behavior_pack/entities/${profile.id}.json`)["minecraft:entity"].components;
    const avoid = components["minecraft:behavior.avoid_mob_type"];
    assert.ok(avoid, profile.id + " must avoid nearby players");
    assert.equal(avoid.priority, 2);
    assert.deepEqual(avoid.entity_types.map(entry => entry.filters?.value), ["player"],
      profile.id + " must avoid players only, not a custom predator family");
    assert.ok(avoid.entity_types.every(entry => entry.max_dist === 8));
    assert.equal(avoid.walk_speed_multiplier, 1.3);
    assert.equal(avoid.sprint_speed_multiplier, 1.6);
    assert.ok(avoid.entity_types.every(entry => entry.walk_speed_multiplier === undefined && entry.sprint_speed_multiplier === undefined));
    assert.equal(avoid.walk_speed_multiplier, 1.3, profile.id + " walk speed multiplier belongs on avoid behavior root");
    assert.equal(avoid.sprint_speed_multiplier, 1.6, profile.id + " sprint speed multiplier belongs on avoid behavior root");
    assert.ok(avoid.entity_types.every(entry => entry.walk_speed_multiplier === undefined && entry.sprint_speed_multiplier === undefined),
      profile.id + " must not nest speed multipliers under entity_types");
  }
});


test("freshwater fish use one native bucket interaction path without a competing scripted capture system", () => {
  const runtime = readFileSync(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");
  const catalog = readJson("packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json");
  for (const profile of catalog.entries) {
    const components = readJson(`packs/behavior_pack/entities/${profile.id}.json`)[ "minecraft:entity" ].components;
    assert.deepEqual(components["minecraft:bucketable"], {}, profile.id + " must rely on native bucketable");
  }
  assert.doesNotMatch(runtime, /minecraft:fishing_hook|minecraft:bucketable/);
  const coverage = readJson("packs/behavior_pack/data/fauna-runtime-coverage.json");
  assert.equal(coverage.freshwaterFishBehaviorAudit.bedrockStatus.fishing_bobber_response, "not_implemented");
  assert.equal(coverage.freshwaterFishBehaviorAudit.bedrockStatus.stationary_player_exemption, "not_implemented");
  assert.equal(coverage.freshwaterFishBehaviorAudit.bedrockStatus.sneaking_player_exemption_outside_water, "not_implemented");
  assert.equal(coverage.freshwaterFishBehaviorAudit.bedrockStatus.water_only_ambient_sound, "not_implemented");
  assert.equal(coverage.freshwaterFishBehaviorAudit.bedrockStatus.custom_fish_movement_controller, "approximated_with_native_swim_float_wander_not_exact");
  assert.match(coverage.freshwaterFishBehaviorAudit.caveat, /Static components do not verify in-game spawning, capture persistence, or fishing-bobber interaction/);
});
