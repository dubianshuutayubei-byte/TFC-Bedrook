import test from "node:test";
import assert from "node:assert/strict";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";

// Values transcribed from the official TFC 1.21.x Field Guide crop table.
// NPK effects use the repository's normalized 0.01 scale (e.g. +30 => +0.30).
const FIELD_GUIDE = {
  barley: [-7, 23, 10, 70, "cereal", { nitrogen: 75 }, { nitrogen: -0.75, phosphorus: 0.20, potassium: 0.20 }],
  oat: [-7, 22, 25, 85, "cereal", { nitrogen: 100 }, { nitrogen: -1, phosphorus: 0.40, potassium: 0.30 }],
  rye: [-7, 18, 15, 80, "cereal", { nitrogen: 100 }, { nitrogen: -1, phosphorus: 0.20, potassium: 0.40 }],
  maize: [-7, 27, 50, 100, "cereal", { nitrogen: 90 }, { nitrogen: -0.90, phosphorus: 0.25, potassium: 0.25 }],
  wheat: [-7, 22, 15, 85, "cereal", { nitrogen: 100 }, { nitrogen: -1, phosphorus: 0.30, potassium: 0.30 }],
  rice: [8, 31, 35, 100, "cereal", { nitrogen: 40, phosphorus: 30, potassium: 30 }, { nitrogen: -0.40, phosphorus: -0.30, potassium: -0.30 }],
  cassava: [10, 31, 45, 100, "legume", { phosphorus: 40, potassium: 20 }, { nitrogen: 0.50, phosphorus: -0.40, potassium: -0.20 }],
  green_beans: [-2, 25, 25, 90, "legume", { phosphorus: 50, potassium: 40 }, { nitrogen: 0.80, phosphorus: -0.50, potassium: -0.40 }],
  lentils: [-5, 25, 15, 50, "legume", { phosphorus: 20, potassium: 20 }, { nitrogen: 0.80, phosphorus: -0.20, potassium: -0.20 }],
  peanuts: [11, 31, 20, 80, "legume", { phosphorus: 50, potassium: 50 }, { nitrogen: 0.90, phosphorus: -0.50, potassium: -0.50 }],
  soybean: [-7, 22, 25, 90, "legume", { phosphorus: 60, potassium: 30 }, { nitrogen: 0.80, phosphorus: -0.60, potassium: -0.30 }],
  beet: [-10, 27, 10, 70, "vegetable", { nitrogen: 40, phosphorus: 30, potassium: 50 }, { nitrogen: -0.40, phosphorus: -0.30, potassium: -0.50 }],
  cabbage: [-10, 27, 10, 65, "vegetable", { nitrogen: 50, phosphorus: 20, potassium: 40 }, { nitrogen: -0.50, phosphorus: -0.20, potassium: -0.40 }],
  carrot: [-10, 27, 15, 85, "vegetable", { nitrogen: 50, phosphorus: 30, potassium: 40 }, { nitrogen: -0.50, phosphorus: -0.30, potassium: -0.40 }],
  garlic: [-3, 22, 10, 70, "vegetable", { nitrogen: 40, phosphorus: 20, potassium: 50 }, { nitrogen: -0.40, phosphorus: -0.20, potassium: -0.50 }],
  potato: [-7, 22, 35, 90, "vegetable", { nitrogen: 40, phosphorus: 20, potassium: 60 }, { nitrogen: -0.40, phosphorus: -0.20, potassium: -0.60 }],
  pumpkin: [-7, 27, 20, 85, "spreading_vegetable", { nitrogen: 40, phosphorus: 30, potassium: 60 }, { nitrogen: -0.40, phosphorus: -0.30, potassium: -0.60 }],
  melon: [5, 31, 35, 100, "spreading_vegetable", { nitrogen: 30, phosphorus: 40, potassium: 65 }, { nitrogen: -0.30, phosphorus: -0.40, potassium: -0.65 }],
  tomato: [2, 31, 20, 85, "vegetable", { nitrogen: 40, phosphorus: 50, potassium: 60 }, { nitrogen: -0.40, phosphorus: -0.50, potassium: -0.60 }],
  red_bell_pepper: [11, 31, 30, 95, "pickable_vegetable", { nitrogen: 30, phosphorus: 40, potassium: 50 }, { nitrogen: -0.30, phosphorus: -0.40, potassium: -0.50 }],
  yellow_bell_pepper: [11, 31, 30, 95, "pickable_vegetable", { nitrogen: 30, phosphorus: 40, potassium: 50 }, { nitrogen: -0.30, phosphorus: -0.40, potassium: -0.50 }],
  onion: [-5, 26, 15, 85, "vegetable", { nitrogen: 40, phosphorus: 40, potassium: 40 }, { nitrogen: -0.40, phosphorus: -0.40, potassium: -0.40 }],
  squash: [-7, 25, 15, 85, "vegetable", { nitrogen: 25, phosphorus: 45, potassium: 50 }, { nitrogen: -0.25, phosphorus: -0.45, potassium: -0.50 }],
  alfalfa: [-32, 8, 40, 100, "cover", {}, { nitrogen: 0.24, phosphorus: 0.15, potassium: 0.18 }],
  canola: [-30, 6, 20, 75, "cover", {}, { nitrogen: 0.09, phosphorus: 0.18, potassium: 0.30 }],
  radish: [-28, 10, 30, 90, "cover", {}, { nitrogen: 0.15, phosphorus: 0.30, potassium: 0.18 }],
  sugarcane: [16, 31, 25, 100, "misc", { nitrogen: 50, phosphorus: 50, potassium: 50 }, { nitrogen: -0.50, phosphorus: -0.50, potassium: -0.50 }],
  jute: [2, 25, 15, 90, "misc", { nitrogen: 60, phosphorus: 40 }, { nitrogen: -0.60, phosphorus: -0.40, potassium: 0.40 }],
  papyrus: [11, 31, 50, 100, "misc", { nitrogen: 60, potassium: 40 }, { nitrogen: -0.60, phosphorus: 0.40, potassium: -0.40 }]
};

test("all 28 TFC 1.21.x Field Guide crop profiles match temperature, hydration, category and NPK", () => {
  assert.deepEqual(Object.keys(CROP_PROFILES).sort(), Object.keys(FIELD_GUIDE).sort(), "crop catalogue must match the Field Guide set");
  for (const [id, [minT, maxT, minH, maxH, category, demand, effects]] of Object.entries(FIELD_GUIDE)) {
    const profile = CROP_PROFILES[id];
    assert.equal(profile.minTemperatureC, minT, id + " minimum temperature");
    assert.equal(profile.maxTemperatureC, maxT, id + " maximum temperature");
    assert.equal(profile.minHydration, minH, id + " minimum hydration");
    assert.equal(profile.maxHydration, maxH, id + " maximum hydration");
    assert.equal(profile.category, category, id + " category");
    assert.deepEqual(profile.nutrientDemand, demand, id + " NPK demand");
    assert.deepEqual(profile.nutrientEffects, effects, id + " NPK soil effects");
  }
});
