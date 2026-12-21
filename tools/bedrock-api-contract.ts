import { BlockPermutation, world } from "@minecraft/server";

// Compile-time contract against the stable API versions pinned in the BP manifest.
// Keep this module side-effect free: it is a type/API check, not a gameplay script.
export function verifyBedrockApiContract(): void {
  const seed: string = world.seed;
  const overworld = world.getDimension("overworld");

  // Read-only calls verify the signatures used by deterministic wild-crop placement.
  const chunkLoaded: boolean = overworld.isChunkLoaded({ x: 0, y: 64, z: 0 });
  const topmost = overworld.getTopmostBlock({ x: 0, z: 0 });
  const biome = overworld.getBiome({ x: 0, y: 64, z: 0 });
  const cropPermutation = BlockPermutation.resolve("tfc:wild_crop", {
    "tfc:wild_crop_type": "wheat",
    "tfc:wild_crop_state": "mature",
    "tfc:wild_crop_part": "single"
  });

  // Verify mutation API signatures without changing any world blocks.
  const setPermutation: ((permutation: BlockPermutation) => void) | undefined =
    topmost?.setPermutation;
  const setWaterlogged: ((waterlogged: boolean) => void) | undefined =
    topmost?.setWaterlogged;

  void seed;
  void chunkLoaded;
  void biome;
  void cropPermutation;
  void setPermutation;
  void setWaterlogged;
}
