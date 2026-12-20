import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const bp = new URL("../packs/behavior_pack/", import.meta.url);
const read = relative => JSON.parse(fs.readFileSync(new URL(relative, bp), "utf8"));

// Representative annual-mean temperatures from the 2026-12-20 climate audit.
// Mountains shares the stony_peaks fallback used by the runtime climate map.
const biomeTemperatureC = {
  collisional_mountains: 4,
  old_mountains: 4,
  rolling_hills: 10,
  highlands: 12,
  plateau: 20,
  glaciated_mountains: -2,
  river: 12,
  mountains: 4,
};

// Official TFC 1.21.x placed-feature temperature bounds, not the separate
// plant survival profiles. Bedrock biome tags approximate these bounds using
// representative annual means; they cannot model local/seasonal temperatures.
const temperatureRanges = {
  blackberry: [-5.2, 19.4],
  raspberry: [-10.6, 14.0],
  blueberry: [-8.8, 8.6],
  elderberry: [-5.2, 15.8],
  cherry: [-5.2, 14.0],
  green_apple: [-10.6, 10.4],
  lemon: [7.4, 24.8],
  olive: [2.0, 23.0],
  orange: [9.2, 40.0],
  peach: [-3.4, 15.8],
  plum: [-7.0, 12.2],
  red_apple: [-10.6, 10.4],
};

const rulePath = plant => ["blackberry", "raspberry", "blueberry", "elderberry"].includes(plant)
  ? `feature_rules/wild_${plant}_rule.json`
  : `feature_rules/wild_${plant}_sapling_rule.json`;

test("temperature-gated wild fruit rules use only custom biomes inside TFC placement temperature bounds", () => {
  const biomeTags = new Map();
  for (const biome of Object.keys(biomeTemperatureC)) {
    const tags = read(`biomes/${biome}.json`)["minecraft:biome"].components["minecraft:tags"].tags;
    biomeTags.set(biome, tags);
  }

  for (const [plant, [minimum, maximum]] of Object.entries(temperatureRanges)) {
    const tag = `tfc_wild_${plant}`;
    const expected = Object.entries(biomeTemperatureC)
      .filter(([, temperature]) => temperature >= minimum && temperature <= maximum)
      .map(([biome]) => biome)
      .sort();
    const actual = [...biomeTags.entries()]
      .filter(([, tags]) => tags.includes(tag))
      .map(([biome]) => biome)
      .sort();

    assert.deepEqual(actual, expected, plant + " biome tag membership");
    const rule = read(rulePath(plant))["minecraft:feature_rules"];
    assert.deepEqual(rule.conditions["minecraft:biome_filter"], [
      { test: "has_biome_tag", operator: "==", value: tag },
    ], plant + " feature rule tag");
  }
});

test("the common vegetation tag remains available for plants without TFC temperature placement bounds", () => {
  for (const biome of Object.keys(biomeTemperatureC)) {
    const tags = biomeTagsFor(biome);
    assert.ok(tags.includes("tfc_wild_fruit"), biome + " common vegetation tag");
  }
});

function biomeTagsFor(biome) {
  return read(`biomes/${biome}.json`)["minecraft:biome"].components["minecraft:tags"].tags;
}
