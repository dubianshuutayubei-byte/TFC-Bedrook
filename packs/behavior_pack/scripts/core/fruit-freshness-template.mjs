const NUTRITION_CATEGORIES = Object.freeze(["grain", "fruit", "vegetables", "protein", "dairy"]);
const PRESERVATION_METHODS = Object.freeze(["none", "cooked", "dried", "salted", "smoked", "pickled", "fermented", "sealed"]);

function requiredText(value, field) {
  if (typeof value !== "string" || value.trim() === "") throw new TypeError(`${field} must be a non-empty string`);
  return value.trim();
}
function boundedNumber(value, field, min, max) {
  if (!Number.isFinite(value) || value < min || value > max) throw new RangeError(`${field} must be ${min}..${max}`);
  return value;
}

/**
 * Create a canonical food-profiles.json entry for one fruit.
 * IDs intentionally use the existing food/<species> convention.
 */
export function createFruitFreshnessProfile(input = {}) {
  const name = requiredText(input.name, "name");
  if (!/^[a-z0-9_]+$/.test(name)) throw new TypeError("name must be snake_case");
  const displayName = requiredText(input.displayName, "displayName");
  const nutritionAmount = input.nutritionAmount ?? 12;
  const hydration = input.hydration ?? 5;
  const baseDecayPerHour = input.baseDecayPerHour;
  const preservation = input.preservation ?? "none";
  boundedNumber(nutritionAmount, "nutritionAmount", 0, 100);
  boundedNumber(hydration, "hydration", 0, 100);
  boundedNumber(baseDecayPerHour, "baseDecayPerHour", 0, 5);
  if (!PRESERVATION_METHODS.includes(preservation)) throw new TypeError("unsupported preservation method");
  const profile = {
    id: `food/${name}`,
    displayName,
    nutrition: { fruit: nutritionAmount },
    hydration,
    baseDecayPerHour,
    cooked: preservation === "cooked"
  };
  if (preservation !== "none") profile.preservation = preservation;
  return profile;
}

/** Return a copied database with the fruit profile inserted or replaced by ID. */
export function upsertFruitFreshnessProfile(database, input = {}) {
  if (!database || !Array.isArray(database.foods)) throw new TypeError("database.foods is required");
  const profile = createFruitFreshnessProfile(input);
  const foods = database.foods.filter(entry => entry?.id !== profile.id);
  foods.push(profile);
  return { ...database, foods };
}

export const FRUIT_FRESHNESS_PROFILE_SCHEMA = Object.freeze({
  id: "food/<snake_case>",
  nutrition: "fruit: 0..100",
  hydration: "0..100",
  baseDecayPerHour: "required number: 0..5",
  preservation: PRESERVATION_METHODS
});
