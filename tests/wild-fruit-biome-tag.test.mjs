import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = new URL("../packs/behavior_pack/", import.meta.url);
const read = relative => JSON.parse(fs.readFileSync(new URL(relative, root), "utf8"));

test("wild fruit biome tag is present in every custom TFC biome", () => {
  const directory = new URL("biomes/", root);
  const files = fs.readdirSync(directory).filter(name => name.endsWith(".json"));
  assert.ok(files.length >= 8);
  for (const file of files) {
    const biome = JSON.parse(fs.readFileSync(new URL(file, directory), "utf8"))["minecraft:biome"];
    assert.ok(
      biome.components["minecraft:tags"].tags.includes("tfc_wild_fruit"),
      `${file} is missing tfc_wild_fruit`,
    );
  }
});

test("wild strawberry feature rule uses the shared custom-biome vegetation tag", () => {
  const rule = read("feature_rules/wild_strawberry_rule.json")["minecraft:feature_rules"];
  assert.deepEqual(rule.conditions["minecraft:biome_filter"], [
    { test: "has_biome_tag", operator: "==", value: "tfc_wild_fruit" },
  ]);
});
