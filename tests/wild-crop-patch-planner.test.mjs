import test from "node:test";
import assert from "node:assert/strict";
import { planWildCropPatches } from "../packs/behavior_pack/scripts/core/wild-crop-patch-planner.mjs";
import { isWildCropSuitableForClimate } from "../packs/behavior_pack/scripts/core/wild-crop-habitat-service.mjs";

const input = {
  chunkX: -12,
  chunkZ: 37,
  averageTemperatureC: 15,
  averageRainfallMm: 350,
  worldSeed: 123456,
};

test("wild crop patch candidates are deterministic for the same world and chunk", () => {
  assert.deepEqual(planWildCropPatches(input), planWildCropPatches(input));
});

test("wild crop patch candidates remain inside their chunk and use climate-suitable crops", () => {
  const patches = planWildCropPatches(input);
  assert.equal(patches.length, 3);
  for (const patch of patches) {
    assert.ok(patch.x >= 0 && patch.x < 16);
    assert.ok(patch.z >= 0 && patch.z < 16);
    assert.ok(patch.radius >= 0);
    assert.equal(isWildCropSuitableForClimate(patch.cropId, input.averageTemperatureC, input.averageRainfallMm), true);
    assert.equal(Object.isFrozen(patch), true);
  }
  assert.equal(Object.isFrozen(patches), true);
});

test("different chunks and world seeds produce independently sampled layouts", () => {
  const baseline = planWildCropPatches(input);
  const otherChunk = planWildCropPatches({ ...input, chunkX: input.chunkX + 1 });
  const otherSeed = planWildCropPatches({ ...input, worldSeed: input.worldSeed + 1 });
  assert.notDeepEqual(baseline, otherChunk);
  assert.notDeepEqual(baseline, otherSeed);
});

test("unsuitable climates and invalid climate samples produce no candidates", () => {
  assert.deepEqual(planWildCropPatches({ ...input, averageTemperatureC: 100 }), []);
  assert.deepEqual(planWildCropPatches({ ...input, averageRainfallMm: NaN }), []);
});

test("candidate density and radius are bounded", () => {
  assert.deepEqual(planWildCropPatches({ ...input, candidatesPerChunk: 0 }), []);
  assert.equal(planWildCropPatches({ ...input, candidatesPerChunk: 5, patchRadius: 4 }).length, 5);
  assert.throws(() => planWildCropPatches({ ...input, candidatesPerChunk: 17 }), RangeError);
  assert.throws(() => planWildCropPatches({ ...input, patchRadius: 9 }), RangeError);
});
