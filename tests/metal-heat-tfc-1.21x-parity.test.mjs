import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const metals = JSON.parse(await readFile(new URL("../packs/behavior_pack/data/metals.json", import.meta.url)));
const profiles = JSON.parse(await readFile(new URL("../packs/behavior_pack/data/item-heat-profiles.json", import.meta.url)));
const metalById = new Map(metals.metals.map(metal => [metal.id, metal]));

test("all 47 ingot heat profiles follow official TFC 1.21.x heat formulas", () => {
  assert.equal(profiles.profiles.length, 47);
  for (const profile of profiles.profiles) {
    const metal = metalById.get(profile.metalId);
    assert.ok(metal, profile.id + " references a missing metal");
    const units = profile.itemType === "double_ingot" ? 200 : profile.itemType === "ingot" ? 100 : null;
    assert.ok(units, profile.id + " has an unsupported item type for this parity test");
    const expectedHeatCapacity = metal.specificHeatCapacity / 0.003 * (units / 100);
    assert.ok(Math.abs(profile.heatCapacity - expectedHeatCapacity) <= 0.001, profile.id + " heat capacity mismatch");
    // Official TFC item-heat data stores these thresholds as whole degrees C.
    assert.equal(profile.forgingTemperatureC, Math.round(metal.meltTemperatureC * 0.6), profile.id + " forging temperature mismatch");
    assert.equal(profile.weldingTemperatureC, Math.round(metal.meltTemperatureC * 0.8), profile.id + " welding temperature mismatch");
  }
  assert.match(profiles.source, /TerraFirmaCraft.*1\.21\.x/);
});
