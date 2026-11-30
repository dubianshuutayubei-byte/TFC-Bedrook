/** Shared forage block expansion for TFC grazers. Grass-block diets also browse grass plants. */
const GRASS_PLANTS = Object.freeze(["minecraft:short_grass", "minecraft:tall_grass"]);
const FORAGE_CACHE = new WeakMap();

export function getFaunaForageBlocks(grazeBlocks) {
  if (!Array.isArray(grazeBlocks)) return Object.freeze([]);
  const cached = FORAGE_CACHE.get(grazeBlocks);
  if (cached) return cached;
  const blocks = [...new Set(grazeBlocks.filter((id) => typeof id === "string" && id.length > 0))];
  if (blocks.includes("minecraft:grass_block")) {
    for (const id of GRASS_PLANTS) if (!blocks.includes(id)) blocks.push(id);
  }
  const result = Object.freeze(blocks);
  FORAGE_CACHE.set(grazeBlocks, result);
  return result;
}
