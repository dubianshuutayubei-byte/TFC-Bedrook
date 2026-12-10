// Lifecycle and fruiting data transcribed from TerraFirmaCraft 1.21.x FruitBlocks.java.
// Month indexes follow the TFC calendar order (0 = January, 11 = December).
export const FRUIT_PLANT_PROFILES = Object.freeze({
  "cranberry": {
    "kind": "waterlogged_berry_bush",
    "product": "tfc:food/cranberry",
    "lifecycle": [
      "dormant",
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant"
    ]
  },
  "banana": {
    "kind": "banana_plant",
    "product": "tfc:food/banana",
    "harvestYield": 3,
    "lifecycle": [
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant",
      "dormant"
    ]
  },
  "blackberry": {
    "kind": "spreading_berry_bush",
    "product": "tfc:food/blackberry",
    "maxHeight": 4,
    "lifecycle": [
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant",
      "dormant",
      "dormant"
    ]
  },
  "raspberry": {
    "kind": "spreading_berry_bush",
    "product": "tfc:food/raspberry",
    "maxHeight": 3,
    "lifecycle": [
      "dormant",
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant"
    ]
  },
  "blueberry": {
    "kind": "spreading_berry_bush",
    "product": "tfc:food/blueberry",
    "maxHeight": 2,
    "lifecycle": [
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant",
      "dormant"
    ]
  },
  "elderberry": {
    "kind": "spreading_berry_bush",
    "product": "tfc:food/elderberry",
    "maxHeight": 3,
    "lifecycle": [
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant",
      "dormant"
    ]
  },
  "snowberry": {
    "kind": "stationary_berry_bush",
    "product": "tfc:food/snowberry",
    "lifecycle": [
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant",
      "dormant"
    ]
  },
  "bunchberry": {
    "kind": "stationary_berry_bush",
    "product": "tfc:food/bunchberry",
    "lifecycle": [
      "dormant",
      "dormant",
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant"
    ]
  },
  "gooseberry": {
    "kind": "stationary_berry_bush",
    "product": "tfc:food/gooseberry",
    "lifecycle": [
      "dormant",
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant"
    ]
  },
  "cloudberry": {
    "kind": "stationary_berry_bush",
    "product": "tfc:food/cloudberry",
    "lifecycle": [
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant",
      "dormant"
    ]
  },
  "strawberry": {
    "kind": "stationary_berry_bush",
    "product": "tfc:food/strawberry",
    "lifecycle": [
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant",
      "dormant",
      "dormant",
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy"
    ]
  },
  "wintergreen_berry": {
    "kind": "stationary_berry_bush",
    "product": "tfc:food/wintergreen_berry",
    "lifecycle": [
      "dormant",
      "dormant",
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting"
    ]
  },
  "cherry": {
    "kind": "fruit_tree",
    "product": "tfc:food/cherry",
    "growthDays": 8,
    "lifecycle": [
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant",
      "dormant",
      "dormant",
      "dormant",
      "healthy"
    ]
  },
  "green_apple": {
    "kind": "fruit_tree",
    "product": "tfc:food/green_apple",
    "growthDays": 10,
    "lifecycle": [
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant"
    ]
  },
  "lemon": {
    "kind": "fruit_tree",
    "product": "tfc:food/lemon",
    "growthDays": 8,
    "lifecycle": [
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant",
      "dormant",
      "dormant"
    ]
  },
  "olive": {
    "kind": "fruit_tree",
    "product": "tfc:food/olive",
    "growthDays": 12,
    "lifecycle": [
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant"
    ]
  },
  "orange": {
    "kind": "fruit_tree",
    "product": "tfc:food/orange",
    "growthDays": 7,
    "lifecycle": [
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant",
      "dormant"
    ]
  },
  "peach": {
    "kind": "fruit_tree",
    "product": "tfc:food/peach",
    "growthDays": 11,
    "lifecycle": [
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant",
      "dormant",
      "dormant",
      "dormant",
      "healthy"
    ]
  },
  "plum": {
    "kind": "fruit_tree",
    "product": "tfc:food/plum",
    "growthDays": 8,
    "lifecycle": [
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant",
      "dormant",
      "dormant",
      "dormant"
    ]
  },
  "red_apple": {
    "kind": "fruit_tree",
    "product": "tfc:food/red_apple",
    "growthDays": 10,
    "lifecycle": [
      "dormant",
      "dormant",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "healthy",
      "flowering",
      "flowering",
      "fruiting",
      "dormant",
      "dormant"
    ]
  }
});

// Keep lifecycle arrays immutable; shallow-freezing the catalogue alone still
// allowed consumers to alter the seasonal harvest calendar at runtime.
for (const profile of Object.values(FRUIT_PLANT_PROFILES)) {
  if (Array.isArray(profile.lifecycle)) Object.freeze(profile.lifecycle);
  Object.freeze(profile);
}
export const FRUIT_PLANT_LIFECYCLES = Object.freeze(["dormant","healthy","flowering","fruiting"]);

export function getFruitPlantLifecycle(plantId, monthIndex) {
  const profile = FRUIT_PLANT_PROFILES[String(plantId ?? "")];
  if (!profile) return null;
  const month = Number(monthIndex);
  if (!Number.isInteger(month) || month < 0 || month > 11) return null;
  return profile.lifecycle[month] ?? null;
}

export function isFruitPlantHarvestable(plantId, monthIndex) {
  return getFruitPlantLifecycle(plantId, monthIndex) === "fruiting";
}

export function validateFruitPlantProfiles(profiles = FRUIT_PLANT_PROFILES) {
  const errors = [];
  for (const [id, profile] of Object.entries(profiles ?? {})) {
    if (!profile || typeof profile !== "object") { errors.push(id + ":invalid_profile"); continue; }
    if (!["waterlogged_berry_bush","banana_plant","spreading_berry_bush","stationary_berry_bush","fruit_tree"].includes(profile.kind)) errors.push(id + ":invalid_kind");
    if (profile.product !== "tfc:food/" + id) errors.push(id + ":invalid_product");
    if (!Array.isArray(profile.lifecycle) || profile.lifecycle.length !== 12 || profile.lifecycle.some(stage => !FRUIT_PLANT_LIFECYCLES.includes(stage))) errors.push(id + ":invalid_lifecycle");
    if (profile.harvestYield !== undefined && (!Number.isInteger(profile.harvestYield) || profile.harvestYield < 1 || profile.harvestYield > 64)) errors.push(id + ":invalid_harvest_yield");
    if (profile.kind === "banana_plant" && !Number.isInteger(profile.harvestYield)) errors.push(id + ":missing_harvest_yield");
    if (profile.kind === "spreading_berry_bush" && (!Number.isInteger(profile.maxHeight) || profile.maxHeight < 1)) errors.push(id + ":invalid_max_height");
    if (profile.kind === "fruit_tree" && (!Number.isInteger(profile.growthDays) || profile.growthDays < 1)) errors.push(id + ":invalid_growth_days");
  }
  return errors;
}
