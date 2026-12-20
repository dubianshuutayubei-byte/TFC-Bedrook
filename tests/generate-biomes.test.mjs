import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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

test("official TFC 1.21.x biome tag mapping covers all five ore placement groups", async () => {
  const data = JSON.parse(await readFile(new URL("../packs/behavior_pack/data/biome-placement-profiles.json", import.meta.url), "utf8"));
  const profiles = new Map(data.profiles.map(profile => [profile.id, profile]));
  const required = new Set([
    "tfc_veins",
    "tfc_collisional_mountains_veins",
    "tfc_montane_veins",
    "tfc_river_veins",
    "tfc_kaolin_veins",
  ]);
  const present = new Set(data.profiles.flatMap(profile => profile.tags));
  for (const tag of required) assert.ok(present.has(tag), `Missing placement tag ${tag}`);
  for (const profile of data.profiles) assert.ok(profile.tags.includes("tfc_veins"), `${profile.id} lacks common veins tag`);
  assert.ok(profiles.get("collisional_mountains").tags.includes("tfc_collisional_mountains_veins"));
  assert.ok(profiles.get("river").tags.includes("tfc_river_veins"));
  for (const id of ["plateau", "old_mountains", "rolling_hills", "highlands"]) {
    assert.ok(profiles.get(id).tags.includes("tfc_kaolin_veins"), `${id} lacks kaolin tag`);
  }
});

test("small-bush forest tag requires at least one forest-like replacement target", () => {
  const profile = { ...source.profiles[0], tags: ["tfc_small_bush_forest_habitat"] };
  assert.throws(
    () => compileBiomeDefinition(profile),
    /small-bush forest tag without a forest-like replacement target/,
  );
  const mixed = compileBiomeDefinition({ ...profile, targets: ["meadow", "windswept_forest"] });
  assert.deepEqual(
    mixed["minecraft:biome"].components["minecraft:replace_biomes"].replacements[0].targets,
    ["meadow", "windswept_forest"],
  );
});

test("biome generator rejects duplicate biome tags", () => {
  assert.throws(() => compileBiomeDefinition({ ...source.profiles[0], tags: ["tfc_veins", "tfc_veins"] }), /duplicate tags/);
});
