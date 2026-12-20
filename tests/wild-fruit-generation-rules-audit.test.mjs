import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), "utf8"));
const species = [
  ["banana", "tfc_warm_fruit_habitat", 50],
  ["blackberry", "tfc_wild_blackberry", 22],
  ["blueberry", "tfc_wild_blueberry", 22],
  ["bunchberry", "tfc_small_bush_forest_habitat", 16],
  ["cherry_sapling", "tfc_wild_cherry", 50],
  ["cloudberry", "tfc_small_bush_forest_habitat", 16],
  ["cranberry", "tfc_river_fruit_habitat", 16],
  ["elderberry", "tfc_wild_elderberry", 22],
  ["gooseberry", "tfc_small_bush_forest_habitat", 16],
  ["green_apple_sapling", "tfc_wild_green_apple", 50],
  ["lemon_sapling", "tfc_wild_lemon", 50],
  ["olive_sapling", "tfc_wild_olive", 50],
  ["orange_sapling", "tfc_wild_orange", 50],
  ["peach_sapling", "tfc_wild_peach", 50],
  ["plum_sapling", "tfc_wild_plum", 50],
  ["raspberry", "tfc_wild_raspberry", 22],
  ["red_apple_sapling", "tfc_wild_red_apple", 50],
  ["snowberry", "tfc_small_bush_forest_habitat", 16],
  ["strawberry", "tfc_small_bush_forest_habitat", 8],
  ["wintergreen_berry", "tfc_small_bush_forest_habitat", 16]
];
const biomes = ["collisional_mountains","glaciated_mountains","highlands","mountains","old_mountains","plateau","river","rolling_hills"];

test("all 20 wild fruit rules reference an existing feature chain and assigned biome tag", () => {
  const assignedTags = new Set();
  for (const biomeName of biomes) {
    const biome = read(`../packs/behavior_pack/biomes/${biomeName}.json`)["minecraft:biome"];
    for (const tag of biome.components?.["minecraft:tags"]?.tags ?? []) assignedTags.add(tag);
  }
  for (const [name, tag, denominator] of species) {
    const rule = read(`../packs/behavior_pack/feature_rules/wild_${name}_rule.json`)["minecraft:feature_rules"];
    const biomeFilter = rule.conditions?.["minecraft:biome_filter"] ?? [];
    assert.ok(biomeFilter.some(filter => filter.test === "has_biome_tag" && filter.value === tag), `${name}: biome tag`);
    assert.ok(assignedTags.has(tag), `${name}: tag assigned to a custom biome`);
    assert.equal(rule.conditions?.placement_pass, "surface_pass", `${name}: placement pass`);
    assert.equal(rule.distribution?.iterations?.[0]?.scatter_chance?.denominator, denominator, `${name}: configured chance`);
    const scatterId = rule.distribution?.iterations?.[0]?.scatter_chance ? rule.description?.identifier : null;
    assert.ok(scatterId !== null || rule.distribution?.iterations?.[0], `${name}: feature rule distribution exists`);
    const ruleText = JSON.stringify(rule);
    const scatterMatch = ruleText.match(/tfc:wild_[a-z_]+_scatter_feature/);
    assert.ok(scatterMatch, `${name}: scatter feature reference`);
    const scatter = read(`../packs/behavior_pack/features/${scatterMatch[0].split(":")[1]}.json`)["minecraft:scatter_feature"];
    assert.ok(typeof scatter.places_feature === "string", `${name}: places feature reference`);
    assert.ok(fs.existsSync(new URL(`../packs/behavior_pack/features/${scatter.places_feature.split(":")[1]}.json`, import.meta.url)), `${name}: target feature exists`);
  }
});
