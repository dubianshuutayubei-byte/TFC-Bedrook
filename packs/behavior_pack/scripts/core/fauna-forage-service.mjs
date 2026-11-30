/** Shared forage block expansion for TFC grazers. Grass-block diets also browse grass plants. */
const GRASS_PLANTS = Object.freeze(["minecraft:short_grass", "minecraft:tall_grass"]);

export function getFaunaForageBlocks(grazeBlocks) {
  if (!Array.isArray(grazeBlocks)) return [];
  const blocks = [...new Set(grazeBlocks.filter((id) => typeof id === "string" && id.length > 0))];
  if (blocks.includes("minecraft:grass_block")) {
    for (const id of GRASS_PLANTS) if (!blocks.includes(id)) blocks.push(id);
  }
  return blocks;
}
