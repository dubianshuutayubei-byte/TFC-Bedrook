const DEFAULTS = Object.freeze({
  formatVersion: "1.26.60",
  maxStackSize: 64,
  nutrition: 4,
  saturationModifier: 0.4,
  hydration: 0,
  foodNutrition: 12,
  useDuration: 1.6,
  movementModifier: 0.35
});

const isFiniteInRange = (value, min, max) =>
  Number.isFinite(value) && value >= min && value <= max;

function requiredText(value, field) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new TypeError(`${field} must be a non-empty string`);
  }
  return value.trim();
}

/**
 * Build a Bedrock item JSON definition for one edible TFC fruit.
 * This is a development-time factory; it does not register items at runtime.
 */
export function createFruitItemDefinition(input = {}) {
  const name = requiredText(input.name, "name");
  const displayName = requiredText(input.displayName, "displayName");
  const icon = requiredText(input.icon ?? `tfc_${name}`, "icon");
  const identifier = input.identifier ?? `tfc:food/${name}`;
  if (typeof identifier !== "string" || !/^tfc:food\/[a-z0-9_]+$/.test(identifier)) {
    throw new TypeError("identifier must use tfc:food/<snake_case>");
  }

  const maxStackSize = input.maxStackSize ?? DEFAULTS.maxStackSize;
  const nutrition = input.nutrition ?? DEFAULTS.nutrition;
  const saturationModifier = input.saturationModifier ?? DEFAULTS.saturationModifier;
  const hydration = input.hydration ?? DEFAULTS.hydration;
  const foodNutrition = input.foodNutrition ?? DEFAULTS.foodNutrition;
  const useDuration = input.useDuration ?? DEFAULTS.useDuration;
  const movementModifier = input.movementModifier ?? DEFAULTS.movementModifier;

  if (!Number.isInteger(maxStackSize) || maxStackSize < 1 || maxStackSize > 64) throw new RangeError("maxStackSize must be 1..64");
  if (!Number.isInteger(nutrition) || nutrition < 0 || nutrition > 20) throw new RangeError("nutrition must be 0..20");
  if (!isFiniteInRange(saturationModifier, 0, 2)) throw new RangeError("saturationModifier must be 0..2");
  if (!Number.isInteger(hydration) || hydration < 0 || hydration > 100) throw new RangeError("hydration must be 0..100");
  if (!Number.isInteger(foodNutrition) || foodNutrition < 0 || foodNutrition > 100) throw new RangeError("foodNutrition must be 0..100");
  if (!isFiniteInRange(useDuration, 0.05, 10)) throw new RangeError("useDuration must be 0.05..10");
  if (!isFiniteInRange(movementModifier, 0, 1)) throw new RangeError("movementModifier must be 0..1");

  return {
    format_version: input.formatVersion ?? DEFAULTS.formatVersion,
    "minecraft:item": {
      description: {
        identifier,
        menu_category: { category: "items" }
      },
      components: {
        "minecraft:icon": icon,
        "minecraft:display_name": { value: displayName },
        "minecraft:max_stack_size": maxStackSize,
        "minecraft:food": {
          nutrition,
          saturation_modifier: saturationModifier
        },
        "minecraft:use_animation": "eat",
        "minecraft:use_modifiers": {
          use_duration: useDuration,
          movement_modifier: movementModifier
        },
        "tfc:consume_food": {
          itemId: identifier,
          hydration,
          category: "fruit",
          nutrition: foodNutrition
        }
      }
    }
  };
}

export const FRUIT_ITEM_TEMPLATE_DEFAULTS = DEFAULTS;
