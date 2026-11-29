// Bedrock-side subset of the official TFC 1.21.x entity loot tables.
// Only species whose hide result has been verified against the upstream loot table are listed.
export const VERIFIED_ANIMAL_HIDE_DROPS = Object.freeze({
  "tfc:deer": Object.freeze({ itemId: "tfc:medium_raw_hide", min: 1, max: 1 }),
  "minecraft:cow": Object.freeze({ itemId: "tfc:large_raw_hide", min: 1, max: 1 }),
  "minecraft:sheep": Object.freeze({ itemId: "tfc:small_sheepskin_hide", min: 1, max: 1 })
});

export function getAnimalHideDrop(entityTypeId) {
  if (typeof entityTypeId !== "string") return null;
  const profile = VERIFIED_ANIMAL_HIDE_DROPS[entityTypeId];
  return profile ? { ...profile } : null;
}
