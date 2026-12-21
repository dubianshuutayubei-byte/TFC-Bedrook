import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const metals = JSON.parse(await readFile(new URL("../packs/behavior_pack/data/metals.json", import.meta.url)));
const alloys = JSON.parse(await readFile(new URL("../packs/behavior_pack/data/alloys.json", import.meta.url)));

const officialMeltingPoints = {
  bismuth: 270, bismuth_bronze: 985, black_bronze: 1070, bronze: 950,
  brass: 930, copper: 1080, gold: 1060, nickel: 1453, rose_gold: 960,
  silver: 961, tin: 230, zinc: 420, sterling_silver: 950,
  wrought_iron: 1535, cast_iron: 1535, pig_iron: 1535, steel: 1540,
  black_steel: 1485, blue_steel: 1540, red_steel: 1540, weak_steel: 1540,
  weak_blue_steel: 1540, weak_red_steel: 1540, high_carbon_steel: 1540,
  high_carbon_black_steel: 1540, high_carbon_blue_steel: 1540,
  high_carbon_red_steel: 1540, unknown: 400
};

const officialAlloyComponents = {
  bismuth_bronze: { zinc: [0.2, 0.3], copper: [0.5, 0.65], bismuth: [0.1, 0.2] },
  black_bronze: { copper: [0.5, 0.7], silver: [0.1, 0.25], gold: [0.1, 0.25] },
  brass: { copper: [0.88, 0.92], zinc: [0.08, 0.12] },
  bronze: { copper: [0.88, 0.92], tin: [0.08, 0.12] },
  rose_gold: { copper: [0.15, 0.3], gold: [0.7, 0.85] },
  sterling_silver: { copper: [0.2, 0.4], silver: [0.6, 0.8] },
  weak_blue_steel: { black_steel: [0.5, 0.55], steel: [0.2, 0.25], bismuth_bronze: [0.1, 0.15], sterling_silver: [0.1, 0.15] },
  weak_red_steel: { black_steel: [0.5, 0.55], steel: [0.2, 0.25], brass: [0.1, 0.15], rose_gold: [0.1, 0.15] },
  weak_steel: { steel: [0.5, 0.7], nickel: [0.15, 0.25], black_bronze: [0.15, 0.25] }
};

test("metal catalog matches all 28 official TFC 1.21.x metal definitions and melt points", () => {
  const actual = Object.fromEntries(metals.metals.map(({ id, meltTemperatureC }) => [id, meltTemperatureC]));
  assert.deepEqual(actual, officialMeltingPoints);
  assert.match(metals.source, /TerraFirmaCraft.*1\.21\.x/);
});

test("alloy catalog matches the nine official TFC 1.21.x alloy recipes exactly", () => {
  const actual = Object.fromEntries(alloys.recipes.map(({ id, components }) => [id, components]));
  assert.deepEqual(actual, officialAlloyComponents);
  assert.match(alloys.source, /TerraFirmaCraft.*1\.21\.x/);
});
