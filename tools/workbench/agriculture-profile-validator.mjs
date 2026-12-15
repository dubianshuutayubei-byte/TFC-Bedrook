const CROP_CATEGORIES = new Set(["cereal", "legume", "vegetable", "spreading_vegetable", "pickable_vegetable", "cover", "misc"]);
const FRUIT_KINDS = new Set(["waterlogged_berry_bush", "banana_plant", "spreading_berry_bush", "stationary_berry_bush", "fruit_tree"]);
const FRUIT_STAGES = new Set(["dormant", "healthy", "flowering", "fruiting"]);
const NUTRIENTS = ["nitrogen", "phosphorus", "potassium"];\nconst isNamespacedId = value => typeof value === "string" && /^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(value);

function isRecord(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
function numericRange(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max;
}
function validateNutrients(value, label, errors, { optional = false } = {}) {
  if (!isRecord(value)) {
    if (!optional) errors.push(label + " must be an object");
    return;
  }
  if (!optional) for (const nutrient of NUTRIENTS) if (!Object.hasOwn(value, nutrient)) errors.push(label + "." + nutrient + " is required");\n  for (const [key, amount] of Object.entries(value)) {
    if (!NUTRIENTS.includes(key)) errors.push(label + "." + key + " is not a supported nutrient");
    else if (!Number.isFinite(amount)) errors.push(label + "." + key + " must be a finite number");
  }
}

export function validateAgricultureProfile(type, data) {
  const errors = [];
  if (!isRecord(data)) return ["Root value must be a JSON object"];
  if (type === "crop") {
    for (const [id, profile] of Object.entries(data)) {
      const at = "crops." + id;
      if (!/^[a-z0-9_]+$/.test(id)) errors.push(at + ": invalid ID");
      if (!isRecord(profile)) { errors.push(at + ": profile must be an object"); continue; }
      if (!Number.isFinite(profile.minTemperatureC) || !Number.isFinite(profile.maxTemperatureC) || profile.minTemperatureC > profile.maxTemperatureC) errors.push(at + ": invalid temperature range");
      if (!numericRange(profile.minHydration, 0, 100) || !numericRange(profile.maxHydration, 0, 100) || profile.minHydration > profile.maxHydration) errors.push(at + ": invalid hydration range (0-100)");
      validateNutrients(profile.nutrientDemand, at + ".nutrientDemand", errors, { optional: true });
      validateNutrients(profile.nutrientEffects, at + ".nutrientEffects", errors);
      if (!isNamespacedId(profile.seed)) errors.push(at + ": seed must be a valid namespaced item ID");
      if (!isNamespacedId(profile.harvest)) errors.push(at + ": harvest must be a valid namespaced item ID");
      if (!CROP_CATEGORIES.has(profile.category)) errors.push(at + ": unknown category");
    }
    return errors;
  }
  if (type === "fertilizer") {
    if (data.schemaVersion !== 1) errors.push("schemaVersion must be 1");
    if (!Array.isArray(data.fertilizers)) return [...errors, "fertilizers must be an array"];
    const ids = new Set();
    for (const [index, profile] of data.fertilizers.entries()) {
      const at = "fertilizers[" + index + "]";
      if (!isRecord(profile)) { errors.push(at + " must be an object"); continue; }
      if (!isNamespacedId(profile.id)) errors.push(at + ".id must be a valid namespaced item ID");
      else if (ids.has(profile.id)) errors.push(at + ".id is duplicated: " + profile.id);
      else ids.add(profile.id);
      if (typeof profile.name !== "string" || !profile.name.trim()) errors.push(at + ".name is required");
      if (typeof profile.source !== "string" || !profile.source.trim()) errors.push(at + ".source is required");
      if (!isRecord(profile.nutrients)) errors.push(at + ".nutrients must be an object");
      else for (const nutrient of NUTRIENTS) if (!Number.isFinite(profile.nutrients[nutrient])) errors.push(at + ".nutrients." + nutrient + " must be a finite number");
    }
    return errors;
  }
  if (type === "fruit") {
    for (const [id, profile] of Object.entries(data)) {
      const at = "fruitPlants." + id;
      if (!/^[a-z0-9_]+$/.test(id)) errors.push(at + ": invalid ID");
      if (!isRecord(profile)) { errors.push(at + ": profile must be an object"); continue; }
      if (!FRUIT_KINDS.has(profile.kind)) errors.push(at + ": unknown plant kind");
      if (profile.product !== "tfc:food/" + id) errors.push(at + ": product must match tfc:food/" + id);
      if (!Array.isArray(profile.lifecycle) || profile.lifecycle.length !== 12 || profile.lifecycle.some(stage => !FRUIT_STAGES.has(stage))) errors.push(at + ": lifecycle must contain 12 valid monthly stages");
      if (profile.harvestYield !== undefined && (!Number.isInteger(profile.harvestYield) || profile.harvestYield < 1 || profile.harvestYield > 64)) errors.push(at + ": harvestYield must be an integer from 1 to 64");
      if (profile.kind === "banana_plant" && !Number.isInteger(profile.harvestYield)) errors.push(at + ": banana_plant requires harvestYield");
      if (profile.kind === "spreading_berry_bush" && (!Number.isInteger(profile.maxHeight) || profile.maxHeight < 1)) errors.push(at + ": spreading_berry_bush requires positive maxHeight");
      if (profile.kind === "fruit_tree" && (!Number.isInteger(profile.growthDays) || profile.growthDays < 1)) errors.push(at + ": fruit_tree requires positive growthDays");
    }
    return errors;
  }
  return ["Unknown profile type: " + type];
}

export function createAgricultureDraft(type, id) {
  const safeId = String(id ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
  if (!safeId) throw new Error("Enter a valid lowercase profile ID");
  if (type === "crop") return {
    [safeId]: {
      minTemperatureC: null, maxTemperatureC: null, minHydration: null, maxHydration: null,
      nutrientDemand: {}, nutrientEffects: { nitrogen: null, phosphorus: null, potassium: null },
      seed: "tfc:" + safeId + "_seed", harvest: "tfc:" + safeId, category: "TODO"
    }
  };
  if (type === "fertilizer") return {
    schemaVersion: 1,
    fertilizers: [{ id: "tfc:" + safeId, name: "要入力", nutrients: { nitrogen: null, phosphorus: null, potassium: null }, source: "要入力" }],
    notes: ["NPK値と入手方法はTFC 1.21.xの公式資料で確認してから入力する。"]
  };
  if (type === "fruit") return {
    [safeId]: {
      kind: "TODO", product: "tfc:food/" + safeId, lifecycle: Array(12).fill("TODO")
    }
  };
  throw new Error("Unknown profile type: " + type);
}

export function findDuplicateAgricultureIds(type, candidate, existing) {
  const getIds = (kind, data) => {
    if (!isRecord(data)) return [];
    if (kind === "fertilizer") return Array.isArray(data.fertilizers) ? data.fertilizers.map(item => item?.id).filter(id => typeof id === "string") : [];
    return Object.keys(data);
  };
  const existingIds = new Set(getIds(type, existing));
  return getIds(type, candidate).filter(id => existingIds.has(id));
}

export function createAgricultureTestSource(type, data, testName = "generated agriculture profile") {
  const serialized = JSON.stringify(data, null, 2);
  return `import test from "node:test";
import assert from "node:assert/strict";
import { validateAgricultureProfile } from "../tools/workbench/agriculture-profile-validator.mjs";

test(${JSON.stringify(testName)}, () => {
  const profile = ${serialized};
  assert.deepEqual(validateAgricultureProfile(${JSON.stringify(type)}, profile), []);
});
`;
}
