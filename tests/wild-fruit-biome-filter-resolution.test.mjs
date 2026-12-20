import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const bp = new URL("../packs/behavior_pack/", import.meta.url);
const read = relative => JSON.parse(fs.readFileSync(new URL(relative, bp), "utf8"));
const collectTags = (node, out = []) => {
  if (Array.isArray(node)) {
    for (const child of node) collectTags(child, out);
  } else if (node && typeof node === "object") {
    if (node.test === "has_biome_tag" && typeof node.value === "string") out.push(node.value);
    for (const value of Object.values(node)) collectTags(value, out);
  }
  return out;
};

test("every custom biome tag used by wild fruit rules exists on at least one custom biome", () => {
  const biomeDir = new URL("biomes/", bp);
  const biomeFiles = fs.readdirSync(biomeDir).filter(name => name.endsWith(".json"));
  const available = new Set();
  for (const file of biomeFiles) {
    const biome = JSON.parse(fs.readFileSync(new URL(file, biomeDir), "utf8"))["minecraft:biome"];
    for (const tag of biome.components["minecraft:tags"].tags) available.add(tag);
  }
  const rulesDir = new URL("feature_rules/", bp);
  const rules = fs.readdirSync(rulesDir).filter(name => name.startsWith("wild_") && name.endsWith(".json"));
  for (const file of rules) {
    const rule = JSON.parse(fs.readFileSync(new URL(file, rulesDir), "utf8"))["minecraft:feature_rules"];
    for (const tag of collectTags(rule.conditions["minecraft:biome_filter"])) {
      if (tag.startsWith("tfc_")) assert.ok(available.has(tag), file + " uses unavailable custom biome tag " + tag);
    }
  }
});

test("banana and cranberry habitat filters resolve to their intended custom biomes", () => {
  const plateau = read("biomes/plateau.json")["minecraft:biome"].components["minecraft:tags"].tags;
  const river = read("biomes/river.json")["minecraft:biome"].components["minecraft:tags"].tags;
  const banana = read("feature_rules/wild_banana_rule.json")["minecraft:feature_rules"].conditions["minecraft:biome_filter"];
  const cranberry = read("feature_rules/wild_cranberry_rule.json")["minecraft:feature_rules"].conditions["minecraft:biome_filter"];
  assert.ok(plateau.includes("tfc_warm_fruit_habitat"));
  assert.ok(river.includes("tfc_river_fruit_habitat"));
  assert.deepEqual(collectTags(banana), ["tfc_warm_fruit_habitat"]);
  assert.deepEqual(collectTags(cranberry), ["tfc_river_fruit_habitat"]);
});
