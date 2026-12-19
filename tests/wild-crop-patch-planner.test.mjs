import test from "node:test";
import assert from "node:assert/strict";
import { getWildCropPatchPositions, getRankedPatchCenters, planWildCropPatches, planWildCropPatchLocations, selectWildCropForClimate } from "../packs/behavior_pack/scripts/core/wild-crop-patch-planner.mjs";
import { isWildCropSuitableForClimate } from "../packs/behavior_pack/scripts/core/wild-crop-habitat-service.mjs";


function referenceHash32(value) {
  let hash = value >>> 0;
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x7feb352d);
  hash ^= hash >>> 15;
  hash = Math.imul(hash, 0x846ca68b);
  hash ^= hash >>> 16;
  return hash >>> 0;
}

function referenceSample(seed, chunkX, chunkZ, index, salt) {
  let value = referenceHash32(seed);
  value = referenceHash32(value ^ referenceHash32(chunkX));
  value = referenceHash32(value ^ referenceHash32(chunkZ));
  value = referenceHash32(value ^ referenceHash32(index));
  return referenceHash32(value ^ referenceHash32(salt)) / 0x100000000;
}

function referenceSortedCenters(chunkX, chunkZ, worldSeed, candidatesPerChunk, patchRadius) {
  const minimumCenterSpacing = Math.max(1, patchRadius * 2 + 1);
  const centers = [];
  for (let index = 0; index < candidatesPerChunk; index += 1) {
    const rankedCells = Array.from({ length: 256 }, (_, cell) => {
      const x = cell % 16;
      const z = Math.floor(cell / 16);
      return {
        x,
        z,
        rank: referenceSample(worldSeed, chunkX * 16 + x, chunkZ * 16 + z, index, 53),
        candidateIndex: index,
      };
    }).sort((left, right) => left.rank - right.rank);
    const center = rankedCells.find(candidate => centers.every(existing => {
      const dx = candidate.x - existing.x;
      const dz = candidate.z - existing.z;
      return dx * dx + dz * dz >= minimumCenterSpacing * minimumCenterSpacing;
    }));
    if (center) centers.push(center);
  }
  return centers;
}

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
    assert.ok(patch.positions.length > 0);
    assert.ok(patch.positions.some(position => position.x === patch.x && position.z === patch.z));
    assert.ok(patch.positions.every(position => position.x >= 0 && position.x < 16 && position.z >= 0 && position.z < 16));
    assert.equal(Object.isFrozen(patch.positions), true);
    assert.equal(Object.isFrozen(patch), true);
  }
  assert.equal(Object.isFrozen(patches), true);
});

test("patch expansion produces a circular, unique footprint", () => {
  const positions = getWildCropPatchPositions(8, 8, 2);
  assert.equal(positions.length, 13);
  assert.equal(new Set(positions.map(({ x, z }) => x + "," + z)).size, 13);
  assert.ok(positions.every(({ x, z }) => (x - 8) ** 2 + (z - 8) ** 2 <= 4));
  assert.equal(getWildCropPatchPositions(8, 8, 0).length, 1);
});

test("patch expansion clips at chunk edges without crossing into neighbors", () => {
  const positions = getWildCropPatchPositions(0, 15, 2);
  assert.ok(positions.length > 0);
  assert.ok(positions.every(({ x, z }) => x >= 0 && x <= 2 && z >= 13 && z <= 15));
  assert.throws(() => getWildCropPatchPositions(16, 0, 1), RangeError);
  assert.throws(() => getWildCropPatchPositions(0, 0, 9), RangeError);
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

test("Bedrock string world seeds produce stable independent layouts", () => {
  const seeded = { ...input, worldSeed: "1234567890123456789" };
  assert.deepEqual(planWildCropPatches(seeded), planWildCropPatches(seeded));
  assert.notDeepEqual(planWildCropPatches(seeded), planWildCropPatches({ ...seeded, worldSeed: "1234567890123456790" }));
  assert.throws(() => planWildCropPatches({ ...input, worldSeed: "" }), TypeError);
});

test("patch position traversal is deterministic but not biased to the first corner", () => {
  const firstPositions = new Set();
  for (let seed = 1; seed <= 24; seed += 1) {
    const [patch] = planWildCropPatches({ ...input, worldSeed: seed });
    firstPositions.add(patch.positions[0].x + "," + patch.positions[0].z);
    assert.deepEqual(
      patch.positions,
      planWildCropPatches({ ...input, worldSeed: seed })[0].positions
    );
  }
  assert.ok(firstPositions.size > 1);
});
test("location-based patch geometry is independent of the chunk-center climate", () => {
  const locations = planWildCropPatchLocations({ chunkX: -12, chunkZ: 37, worldSeed: 123456 });
  assert.equal(locations.length, 3);
  assert.deepEqual(locations, planWildCropPatchLocations({ chunkX: -12, chunkZ: 37, worldSeed: 123456 }));
  assert.ok(locations.every(patch => !Object.hasOwn(patch, 'cropId')));
  for (let left = 0; left < locations.length; left += 1) {
    for (let right = left + 1; right < locations.length; right += 1) {
      const dx = locations[left].x - locations[right].x;
      const dz = locations[left].z - locations[right].z;
      assert.ok(dx * dx + dz * dz >= 25, 'patch centers must remain at least five blocks apart');
    }
  }
});

test("planned patch footprints never overlap within a chunk", () => {
  const patches = planWildCropPatchLocations({ ...input, candidatesPerChunk: 3, patchRadius: 2 });
  const footprints = patches.map(patch => new Set(
    getWildCropPatchPositions(patch.x, patch.z, patch.radius)
      .map(({ x, z }) => x + "," + z)
  ));
  for (let left = 0; left < footprints.length; left += 1) {
    for (let right = left + 1; right < footprints.length; right += 1) {
      for (const position of footprints[left]) {
        assert.equal(footprints[right].has(position), false, "separate patches must not share candidate blocks");
      }
    }
  }
});

test("local crop selection is deterministic and filters by the sampled climate", () => {
  const warm = { worldSeed: 'world-a', blockX: 120, blockZ: -45, candidateIndex: 1, averageTemperatureC: 25, averageRainfallMm: 350 };
  const selected = selectWildCropForClimate(warm);
  assert.ok(typeof selected === 'string' && selected.length > 0);
  assert.equal(selectWildCropForClimate(warm), selected);
  assert.equal(isWildCropSuitableForClimate(selected, warm.averageTemperatureC, warm.averageRainfallMm), true);
  assert.equal(selectWildCropForClimate({ ...warm, averageTemperatureC: 100 }), null);
});

test("wild crop patch layouts preserve spacing and non-overlap across many seeds and chunks", () => {
  for (let seed = 1; seed <= 64; seed += 1) {
    for (const [chunkX, chunkZ] of [[-128, -64], [-1, 0], [0, 0], [37, -91], [1024, 2048]]) {
      const patches = planWildCropPatchLocations({
        chunkX,
        chunkZ,
        worldSeed: "stress-" + seed,
        candidatesPerChunk: 3,
        patchRadius: 2
      });
      assert.ok(patches.length <= 3);
      const footprints = patches.map(patch => new Set(
        patch.positions.map(({ x, z }) => x + "," + z)
      ));
      for (let left = 0; left < patches.length; left += 1) {
        assert.ok(patches[left].positions.length > 0);
        for (let right = left + 1; right < patches.length; right += 1) {
          const dx = patches[left].x - patches[right].x;
          const dz = patches[left].z - patches[right].z;
          assert.ok(dx * dx + dz * dz >= 25);
          for (const position of footprints[left]) {
            assert.equal(footprints[right].has(position), false);
          }
        }
      }
      assert.deepEqual(
        patches,
        planWildCropPatchLocations({
          chunkX,
          chunkZ,
          worldSeed: "stress-" + seed,
          candidatesPerChunk: 3,
          patchRadius: 2
        })
      );
    }
  }
});

test("wild crop patch centers do not merge across neighboring chunk seams", () => {
  for (let seed = 1; seed <= 16; seed += 1) {
    const chunks = [];
    for (let chunkZ = -1; chunkZ <= 1; chunkZ += 1) {
      for (let chunkX = -1; chunkX <= 1; chunkX += 1) {
        chunks.push({
          chunkX,
          chunkZ,
          patches: planWildCropPatchLocations({
            chunkX,
            chunkZ,
            worldSeed: "seam-" + seed,
            candidatesPerChunk: 3,
            patchRadius: 2
          })
        });
      }
    }
    const centers = chunks.flatMap(({ chunkX, chunkZ, patches }) =>
      patches.map(patch => ({
        x: chunkX * 16 + patch.x,
        z: chunkZ * 16 + patch.z
      }))
    );
    for (let left = 0; left < centers.length; left += 1) {
      for (let right = left + 1; right < centers.length; right += 1) {
        const dx = centers[left].x - centers[right].x;
        const dz = centers[left].z - centers[right].z;
        assert.ok(dx * dx + dz * dz >= 25, "patch centers must remain five blocks apart across chunk seams");
      }
    }
  }
});

test("single-pass patch center selection exactly matches the former stable-sort algorithm", () => {
  for (let seed = 1; seed <= 32; seed += 1) {
    for (const [chunkX, chunkZ] of [[-128, -64], [-1, 0], [0, 0], [37, -91], [1024, 2048]]) {
      for (const patchRadius of [0, 1, 2, 4, 8]) {
        const candidatesPerChunk = 1 + (seed % 6);
        assert.deepEqual(
          getRankedPatchCenters(chunkX, chunkZ, seed * 7919, candidatesPerChunk, patchRadius),
          referenceSortedCenters(chunkX, chunkZ, seed * 7919, candidatesPerChunk, patchRadius)
        );
      }
    }
  }
});
