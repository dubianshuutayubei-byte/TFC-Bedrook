import test from "node:test";
import assert from "node:assert/strict";
import { getBiomeClimateProfile } from "../packs/behavior_pack/scripts/core/climate-service.mjs";
import { createSoilState } from "../packs/behavior_pack/scripts/core/agriculture-service.mjs";
import placement from "../packs/behavior_pack/data/biome-placement-profiles.json" with { type: "json" };

// Official TFC 1.21.x Field Guide regional generation ranges.
// These are used for diagnostics only, never as Bedrock Feature Rule gates.
const smallBushes = {
  bunchberry: [-14.2, 1.4],
  gooseberry: [-7, 12.2],
  snowberry: [-10.6, 5],
  cloudberry: [-14.2, 6.8],
  strawberry: [-1.6, 17.6],
  wintergreen_berry: [-8.8, 6.8],
};
const expectedTemperatureCandidates = {
  bunchberry: ["glaciated_mountains"],
  gooseberry: ["glaciated_mountains", "highlands", "old_mountains", "rolling_hills"],
  snowberry: ["glaciated_mountains", "old_mountains"],
  cloudberry: ["glaciated_mountains", "old_mountains"],
  strawberry: ["highlands", "old_mountains", "rolling_hills"],
  wintergreen_berry: ["glaciated_mountains", "old_mountains"],
};
const forestTag = "tfc_small_bush_forest_habitat";

function getForestProfiles() {
  return placement.profiles.filter(profile => profile.tags.includes(forestTag));
}

test("small-bush temperature overlap is a diagnostic, not a generation gate", () => {
  const profiles = getForestProfiles();
  const actual = {};
  for (const [species, [min, max]] of Object.entries(smallBushes)) {
    actual[species] = profiles
      .filter(profile => {
        const climate = getBiomeClimateProfile(`tfc:${profile.id}`);
        return climate.meanAnnualTempC >= min && climate.meanAnnualTempC <= max;
      })
      .map(profile => profile.id)
      .sort();
  }
  assert.deepEqual(actual, expectedTemperatureCandidates);
});

test("regional rainfall remains unknown until authoritative worldgen climate is supplied", () => {
  assert.equal(createSoilState().annualRainfallMm, null);
});

test("the diagnostic only considers the existing forest candidate biome set", () => {
  assert.deepEqual(
    getForestProfiles().map(profile => profile.id).sort(),
    ["glaciated_mountains", "highlands", "old_mountains", "rolling_hills"]
  );
});
