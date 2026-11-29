import test from "node:test";
import assert from "node:assert/strict";
import { buildBiomeFiles, compileBiomeDefinition } from "../tools/generate-biomes.mjs";

const source = {
  profiles: [{
    id: "river", tags: ["tfc_veins", "tfc_river_veins"], targets: ["river", "frozen_river"],
    amount: 1, noiseFrequencyScale: 4, temperature: 0.5, downfall: 0.6,
  }],
};

test("biome generator compiles a namespaced biome with tags and partial replacement", () => {
  const result = compileBiomeDefinition(source.profiles[0]);
  assert.equal(result.format_version, "1.26.60");
  assert.equal(result["minecraft:biome"].description.identifier, "tfc:river");
  assert.deepEqual(result["minecraft:biome"].components["minecraft:tags"].tags, ["tfc_veins", "tfc_river_veins"]);
  assert.deepEqual(result["minecraft:biome"].components["minecraft:replace_biomes"].replacements[0].targets, ["river", "frozen_river"]);
});

test("biome generator rejects namespaced or duplicate replacement targets", () => {
  assert.throws(() => compileBiomeDefinition({ ...source.profiles[0], targets: ["minecraft:river"] }), /unnamespaced/);
  assert.throws(() => compileBiomeDefinition({ ...source.profiles[0], targets: ["river", "river"] }), /duplicate/);
});

test("biome generator rejects invalid replacement probability and frequency", () => {
  assert.throws(() => compileBiomeDefinition({ ...source.profiles[0], amount: 0 }), /amount/);
  assert.throws(() => compileBiomeDefinition({ ...source.profiles[0], noiseFrequencyScale: 101 }), /noiseFrequencyScale/);
});

test("biome generator builds deterministic filenames and rejects duplicate profiles", () => {
  assert.deepEqual(Object.keys(buildBiomeFiles(source)), ["river.json"]);
  assert.throws(() => buildBiomeFiles({ profiles: [source.profiles[0], source.profiles[0]] }), /Duplicate/);
});
