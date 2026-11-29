export const HEATED_METAL_PROFILES = Object.freeze({
  "tfc:heated_copper_ingot": Object.freeze({ initialTemperatureC: 1080, heatCapacity: 2.857, forgingTemperatureC: 648 }),
  "tfc:heated_tin_ingot": Object.freeze({ initialTemperatureC: 230, heatCapacity: 7.143, forgingTemperatureC: 138 }),
  "tfc:heated_bronze_ingot": Object.freeze({ initialTemperatureC: 950, heatCapacity: 2.857, forgingTemperatureC: 570 })
});

// Only items that currently have real Behavior Pack definitions may be emitted.
// Metal database entries alone do not imply that an ingot item exists yet.
export const CASTING_OUTPUT_ITEMS = Object.freeze({
  copper: "tfc:heated_copper_ingot",
  tin: "tfc:heated_tin_ingot",
  bronze: "tfc:heated_bronze_ingot"
});

function castingMetalId(casting) {
  if (!casting || typeof casting !== "object" || Array.isArray(casting)) throw new TypeError("casting is required");
  if (typeof casting.alloyId === "string" && casting.alloyId.length > 0) return casting.alloyId;
  const components = casting.components;
  if (!components || typeof components !== "object" || Array.isArray(components)) throw new TypeError("casting components are required");
  const active = Object.entries(components).filter(([, amount]) => Number.isFinite(amount) && amount > 0);
  if (active.length !== 1) throw new Error("casting must identify one metal or a resolved alloy");
  return active[0][0];
}

/** Resolves only outputs backed by an actual Behavior Pack item definition. */
export function resolveCastingOutputItemId(casting) {
  const metalId = castingMetalId(casting);
  const itemId = CASTING_OUTPUT_ITEMS[metalId];
  if (!itemId) throw new Error(`unsupported_casting_output:${metalId}`);
  return { itemId, heated: true, metalId };
}

/** Creates a Bedrock ItemStack and stamps the shared thermal properties. */
export function createCastingOutputStack(casting, ItemStackConstructor, nowTick) {
  if (typeof ItemStackConstructor !== "function") throw new TypeError("ItemStack constructor is required");
  if (!Number.isInteger(nowTick) || nowTick < 0) throw new RangeError("nowTick must be a non-negative integer");
  const output = resolveCastingOutputItemId(casting);
  const stack = new ItemStackConstructor(output.itemId, 1);
  const profile = HEATED_METAL_PROFILES[output.itemId];
  stack.setDynamicProperties({
    "tfc:temperature_c": Number.isFinite(casting.temperatureC) ? casting.temperatureC : profile.initialTemperatureC,
    "tfc:heat_updated_tick": nowTick
  });
  return { stack, ...output };
}
