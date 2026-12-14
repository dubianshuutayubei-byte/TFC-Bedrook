// Canonical TFC crop definitions. Generated runtime module mirrored by data/crops.json.
export const CROP_PROFILES = Object.freeze({
  "wheat": {
    "category": "cereal",
    "growthStages": 8,
    "minTemperatureC": -7,
    "maxTemperatureC": 22,
    "minHydration": 15,
    "maxHydration": 85,
    "nutrientDemand": {
      "nitrogen": 100
    },
    "nutrientEffects": {
      "nitrogen": -1,
      "phosphorus": 0.3,
      "potassium": 0.3
    },
    "seed": "tfc:crop_seed",
    "harvest": "tfc:grain"
  },
  "maize": {
    "category": "cereal",
    "growthStages": 6,
    "bottomStages": 3,
    "minTemperatureC": -7,
    "maxTemperatureC": 27,
    "minHydration": 50,
    "maxHydration": 100,
    "nutrientDemand": {
      "nitrogen": 90
    },
    "nutrientEffects": {
      "nitrogen": -0.9,
      "phosphorus": 0.25,
      "potassium": 0.25
    },
    "seed": "tfc:maize_seed",
    "harvest": "tfc:maize",
    "twoBlock": true
  },
  "potato": {
    "category": "vegetable",
    "growthStages": 7,
    "minTemperatureC": -7,
    "maxTemperatureC": 22,
    "minHydration": 35,
    "maxHydration": 90,
    "nutrientDemand": {
      "nitrogen": 40,
      "phosphorus": 20,
      "potassium": 60
    },
    "nutrientEffects": {
      "nitrogen": -0.4,
      "phosphorus": -0.2,
      "potassium": -0.6
    },
    "seed": "tfc:potato_seed",
    "harvest": "tfc:potato"
  },
  "barley": {
    "category": "cereal",
    "growthStages": 8,
    "minTemperatureC": -7,
    "maxTemperatureC": 23,
    "minHydration": 10,
    "maxHydration": 70,
    "nutrientDemand": {
      "nitrogen": 75
    },
    "nutrientEffects": {
      "nitrogen": -0.75,
      "phosphorus": 0.2,
      "potassium": 0.2
    },
    "seed": "tfc:barley_seed",
    "harvest": "tfc:barley"
  },
  "oat": {
    "category": "cereal",
    "growthStages": 8,
    "minTemperatureC": -7,
    "maxTemperatureC": 22,
    "minHydration": 25,
    "maxHydration": 85,
    "nutrientDemand": {
      "nitrogen": 100
    },
    "nutrientEffects": {
      "nitrogen": -1,
      "phosphorus": 0.4,
      "potassium": 0.3
    },
    "seed": "tfc:oat_seed",
    "harvest": "tfc:oat"
  },
  "rye": {
    "category": "cereal",
    "growthStages": 8,
    "minTemperatureC": -7,
    "maxTemperatureC": 18,
    "minHydration": 15,
    "maxHydration": 80,
    "nutrientDemand": {
      "nitrogen": 100
    },
    "nutrientEffects": {
      "nitrogen": -1,
      "phosphorus": 0.2,
      "potassium": 0.4
    },
    "seed": "tfc:rye_seed",
    "harvest": "tfc:rye"
  },
  "beet": {
    "category": "vegetable",
    "growthStages": 6,
    "minTemperatureC": -10,
    "maxTemperatureC": 27,
    "minHydration": 10,
    "maxHydration": 70,
    "nutrientDemand": {
      "nitrogen": 40,
      "phosphorus": 30,
      "potassium": 50
    },
    "nutrientEffects": {
      "nitrogen": -0.4,
      "phosphorus": -0.3,
      "potassium": -0.5
    },
    "seed": "tfc:beet_seed",
    "harvest": "tfc:beet"
  },
  "cabbage": {
    "category": "vegetable",
    "growthStages": 6,
    "minTemperatureC": -10,
    "maxTemperatureC": 27,
    "minHydration": 10,
    "maxHydration": 65,
    "nutrientDemand": {
      "nitrogen": 50,
      "phosphorus": 20,
      "potassium": 40
    },
    "nutrientEffects": {
      "nitrogen": -0.5,
      "phosphorus": -0.2,
      "potassium": -0.4
    },
    "seed": "tfc:cabbage_seed",
    "harvest": "tfc:cabbage"
  },
  "carrot": {
    "category": "vegetable",
    "growthStages": 5,
    "minTemperatureC": -10,
    "maxTemperatureC": 27,
    "minHydration": 15,
    "maxHydration": 85,
    "nutrientDemand": {
      "nitrogen": 50,
      "phosphorus": 30,
      "potassium": 40
    },
    "nutrientEffects": {
      "nitrogen": -0.5,
      "phosphorus": -0.3,
      "potassium": -0.4
    },
    "seed": "tfc:carrot_seed",
    "harvest": "tfc:carrot"
  },
  "garlic": {
    "category": "vegetable",
    "growthStages": 5,
    "minTemperatureC": -3,
    "maxTemperatureC": 22,
    "minHydration": 10,
    "maxHydration": 70,
    "nutrientDemand": {
      "nitrogen": 40,
      "phosphorus": 20,
      "potassium": 50
    },
    "nutrientEffects": {
      "nitrogen": -0.4,
      "phosphorus": -0.2,
      "potassium": -0.5
    },
    "seed": "tfc:garlic_seed",
    "harvest": "tfc:garlic"
  },
  "onion": {
    "category": "vegetable",
    "growthStages": 7,
    "minTemperatureC": -5,
    "maxTemperatureC": 26,
    "minHydration": 15,
    "maxHydration": 85,
    "nutrientDemand": {
      "nitrogen": 40,
      "phosphorus": 40,
      "potassium": 40
    },
    "nutrientEffects": {
      "nitrogen": -0.4,
      "phosphorus": -0.4,
      "potassium": -0.4
    },
    "seed": "tfc:onion_seed",
    "harvest": "tfc:onion"
  },
  "squash": {
    "category": "vegetable",
    "growthStages": 8,
    "minTemperatureC": -7,
    "maxTemperatureC": 25,
    "minHydration": 15,
    "maxHydration": 85,
    "nutrientDemand": {
      "nitrogen": 25,
      "phosphorus": 45,
      "potassium": 50
    },
    "nutrientEffects": {
      "nitrogen": -0.25,
      "phosphorus": -0.45,
      "potassium": -0.5
    },
    "seed": "tfc:squash_seed",
    "harvest": "tfc:squash"
  },
  "lentils": {
    "category": "legume",
    "growthStages": 6,
    "minTemperatureC": -5,
    "maxTemperatureC": 25,
    "minHydration": 15,
    "maxHydration": 50,
    "nutrientDemand": {
      "phosphorus": 20,
      "potassium": 20
    },
    "nutrientEffects": {
      "nitrogen": 0.8,
      "phosphorus": -0.2,
      "potassium": -0.2
    },
    "seed": "tfc:lentils_seed",
    "harvest": "tfc:lentils"
  },
  "soybean": {
    "category": "legume",
    "growthStages": 7,
    "minTemperatureC": -7,
    "maxTemperatureC": 22,
    "minHydration": 25,
    "maxHydration": 90,
    "nutrientDemand": {
      "phosphorus": 60,
      "potassium": 30
    },
    "nutrientEffects": {
      "nitrogen": 0.8,
      "phosphorus": -0.6,
      "potassium": -0.3
    },
    "seed": "tfc:soybean_seed",
    "harvest": "tfc:soybean"
  },
  "peanuts": {
    "category": "legume",
    "growthStages": 6,
    "minTemperatureC": 11,
    "maxTemperatureC": 31,
    "minHydration": 20,
    "maxHydration": 80,
    "nutrientDemand": {
      "phosphorus": 50,
      "potassium": 50
    },
    "nutrientEffects": {
      "nitrogen": 0.9,
      "phosphorus": -0.5,
      "potassium": -0.5
    },
    "seed": "tfc:peanuts_seed",
    "harvest": "tfc:peanuts"
  },
  "rice": {
    "category": "cereal",
    "growthStages": 8,
    "minTemperatureC": 8,
    "maxTemperatureC": 31,
    "minHydration": 35,
    "maxHydration": 100,
    "nutrientDemand": {
      "nitrogen": 40,
      "phosphorus": 30,
      "potassium": 30
    },
    "nutrientEffects": {
      "nitrogen": -0.4,
      "phosphorus": -0.3,
      "potassium": -0.3
    },
    "seed": "tfc:rice_seed",
    "harvest": "tfc:rice",
    "requiresWater": true
  },
  "cassava": {
    "category": "legume",
    "growthStages": 6,
    "minTemperatureC": 10,
    "maxTemperatureC": 31,
    "minHydration": 45,
    "maxHydration": 100,
    "nutrientDemand": {
      "phosphorus": 40,
      "potassium": 20
    },
    "nutrientEffects": {
      "nitrogen": 0.5,
      "phosphorus": -0.4,
      "potassium": -0.2
    },
    "seed": "tfc:cassava_seed",
    "harvest": "tfc:cassava"
  },
  "green_beans": {
    "category": "legume",
    "growthStages": 8,
    "bottomStages": 4,
    "minTemperatureC": -2,
    "maxTemperatureC": 25,
    "minHydration": 25,
    "maxHydration": 90,
    "nutrientDemand": {
      "phosphorus": 50,
      "potassium": 40
    },
    "nutrientEffects": {
      "nitrogen": 0.8,
      "phosphorus": -0.5,
      "potassium": -0.4
    },
    "seed": "tfc:green_beans_seed",
    "harvest": "tfc:green_beans",
    "twoBlock": true,
    "requiresStick": true
  },
  "pumpkin": {
    "category": "spreading_vegetable",
    "growthStages": 8,
    "minTemperatureC": -7,
    "maxTemperatureC": 27,
    "minHydration": 20,
    "maxHydration": 85,
    "nutrientDemand": {
      "nitrogen": 40,
      "phosphorus": 30,
      "potassium": 60
    },
    "nutrientEffects": {
      "nitrogen": -0.4,
      "phosphorus": -0.3,
      "potassium": -0.6
    },
    "seed": "tfc:pumpkin_seed",
    "harvest": "tfc:pumpkin",
    "spreading": true,
    "fruitBlock": "tfc:pumpkin_fruit"
  },
  "melon": {
    "category": "spreading_vegetable",
    "growthStages": 8,
    "minTemperatureC": 5,
    "maxTemperatureC": 31,
    "minHydration": 35,
    "maxHydration": 100,
    "nutrientDemand": {
      "nitrogen": 30,
      "phosphorus": 40,
      "potassium": 65
    },
    "nutrientEffects": {
      "nitrogen": -0.3,
      "phosphorus": -0.4,
      "potassium": -0.65
    },
    "seed": "tfc:melon_seed",
    "harvest": "tfc:melon",
    "spreading": true,
    "fruitBlock": "tfc:melon_fruit"
  },
  "tomato": {
    "category": "vegetable",
    "growthStages": 8,
    "bottomStages": 4,
    "minTemperatureC": 2,
    "maxTemperatureC": 31,
    "minHydration": 20,
    "maxHydration": 85,
    "nutrientDemand": {
      "nitrogen": 40,
      "phosphorus": 50,
      "potassium": 60
    },
    "nutrientEffects": {
      "nitrogen": -0.4,
      "phosphorus": -0.5,
      "potassium": -0.6
    },
    "seed": "tfc:tomato_seed",
    "harvest": "tfc:tomato",
    "twoBlock": true,
    "requiresStick": true,
    "pickable": true
  },
  "red_bell_pepper": {
    "category": "pickable_vegetable",
    "growthStages": 7,
    "firstHarvestAge": 5,
    "minTemperatureC": 11,
    "maxTemperatureC": 31,
    "minHydration": 30,
    "maxHydration": 95,
    "nutrientDemand": {
      "nitrogen": 30,
      "phosphorus": 40,
      "potassium": 50
    },
    "nutrientEffects": {
      "nitrogen": -0.3,
      "phosphorus": -0.4,
      "potassium": -0.5
    },
    "seed": "tfc:red_bell_pepper_seed",
    "harvest": "tfc:green_bell_pepper",
    "pickable": true
  },
  "yellow_bell_pepper": {
    "category": "pickable_vegetable",
    "growthStages": 7,
    "firstHarvestAge": 5,
    "minTemperatureC": 11,
    "maxTemperatureC": 31,
    "minHydration": 30,
    "maxHydration": 95,
    "nutrientDemand": {
      "nitrogen": 30,
      "phosphorus": 40,
      "potassium": 50
    },
    "nutrientEffects": {
      "nitrogen": -0.3,
      "phosphorus": -0.4,
      "potassium": -0.5
    },
    "seed": "tfc:yellow_bell_pepper_seed",
    "harvest": "tfc:green_bell_pepper",
    "pickable": true
  },
  "alfalfa": {
    "category": "cover",
    "growthStages": 6,
    "minTemperatureC": -32,
    "maxTemperatureC": 8,
    "minHydration": 40,
    "maxHydration": 100,
    "nutrientDemand": {},
    "nutrientEffects": {
      "nitrogen": 0.24,
      "phosphorus": 0.15,
      "potassium": 0.18
    },
    "seed": "tfc:alfalfa_seed",
    "harvest": "tfc:alfalfa"
  },
  "canola": {
    "category": "cover",
    "growthStages": 6,
    "minTemperatureC": -30,
    "maxTemperatureC": 6,
    "minHydration": 20,
    "maxHydration": 75,
    "nutrientDemand": {},
    "nutrientEffects": {
      "nitrogen": 0.09,
      "phosphorus": 0.18,
      "potassium": 0.3
    },
    "seed": "tfc:canola_seed",
    "harvest": "tfc:canola"
  },
  "radish": {
    "category": "cover",
    "growthStages": 6,
    "minTemperatureC": -28,
    "maxTemperatureC": 10,
    "minHydration": 30,
    "maxHydration": 90,
    "nutrientDemand": {},
    "nutrientEffects": {
      "nitrogen": 0.15,
      "phosphorus": 0.3,
      "potassium": 0.18
    },
    "seed": "tfc:radish_seed",
    "harvest": "tfc:radish"
  },
  "sugarcane": {
    "category": "misc",
    "growthStages": 8,
    "bottomStages": 4,
    "minTemperatureC": 16,
    "maxTemperatureC": 31,
    "minHydration": 25,
    "maxHydration": 100,
    "nutrientDemand": {
      "nitrogen": 50,
      "phosphorus": 50,
      "potassium": 50
    },
    "nutrientEffects": {
      "nitrogen": -0.5,
      "phosphorus": -0.5,
      "potassium": -0.5
    },
    "seed": "tfc:sugarcane_seed",
    "harvest": "tfc:sugarcane",
    "twoBlock": true
  },
  "jute": {
    "category": "misc",
    "growthStages": 6,
    "bottomStages": 3,
    "minTemperatureC": 2,
    "maxTemperatureC": 25,
    "minHydration": 15,
    "maxHydration": 90,
    "nutrientDemand": {
      "nitrogen": 60,
      "phosphorus": 40
    },
    "nutrientEffects": {
      "nitrogen": -0.6,
      "phosphorus": -0.4,
      "potassium": 0.4
    },
    "seed": "tfc:jute_seed",
    "harvest": "tfc:jute",
    "twoBlock": true
  },
  "papyrus": {
    "category": "misc",
    "growthStages": 6,
    "bottomStages": 3,
    "minTemperatureC": 11,
    "maxTemperatureC": 31,
    "minHydration": 50,
    "maxHydration": 100,
    "nutrientDemand": {
      "nitrogen": 60,
      "potassium": 40
    },
    "nutrientEffects": {
      "nitrogen": -0.6,
      "phosphorus": 0.4,
      "potassium": -0.4
    },
    "seed": "tfc:papyrus_seed",
    "harvest": "tfc:papyrus",
    "twoBlock": true
  }
});

// Keep the canonical crop catalogue immutable at every nested level.
// A shallow Object.freeze on the exported map still allowed individual crop
// profiles and their nutrient tables to be changed by runtime consumers.
for (const profile of Object.values(CROP_PROFILES)) {
  if (profile.nutrientDemand && typeof profile.nutrientDemand === "object") Object.freeze(profile.nutrientDemand);
  if (profile.nutrientEffects && typeof profile.nutrientEffects === "object") Object.freeze(profile.nutrientEffects);
  for (const field of ["plantingSeasons", "growingSeasons", "harvestSeasons"]) {
    if (Array.isArray(profile[field])) Object.freeze(profile[field]);
  }
  Object.freeze(profile);
}

const CROP_NUTRIENTS = Object.freeze(["nitrogen", "phosphorus", "potassium"]);
const CROP_SEASONS = Object.freeze(["early_spring","mid_spring","late_spring","early_summer","mid_summer","late_summer","early_autumn","mid_autumn","late_autumn","early_winter","mid_winter","late_winter"]);
export function validateCropProfiles(profiles = CROP_PROFILES) {
  const errors = [];
  if (!profiles || typeof profiles !== "object" || Array.isArray(profiles)) return ["invalid_catalogue"];
  const seenSeeds = new Map();
  const seenFruitBlocks = new Map();
  for (const [id, profile] of Object.entries(profiles)) {
    const fail = reason => errors.push(id + ":" + reason);
    if (!/^[a-z0-9_]+$/.test(id)) fail("invalid_crop_id");
    if (!profile || typeof profile !== "object" || Array.isArray(profile)) {
      fail("invalid_profile");
      continue;
    }
    if (!["cereal", "legume", "vegetable", "spreading_vegetable", "pickable_vegetable", "cover", "misc"].includes(profile.category)) fail("invalid_category");
    if (!Number.isInteger(profile.growthStages) || profile.growthStages < 2 || profile.growthStages > 8) fail("invalid_growthStages");
    if (profile.twoBlock === true) {
      if (!Number.isInteger(profile.bottomStages) || profile.bottomStages < 1 || profile.bottomStages >= profile.growthStages) fail("invalid_bottomStages");
    } else if (profile.bottomStages !== undefined) fail("unexpected_bottomStages");
    if (!Number.isFinite(profile.minTemperatureC) || !Number.isFinite(profile.maxTemperatureC)
      || profile.minTemperatureC > profile.maxTemperatureC) fail("invalid_temperature_range");
    if (!Number.isFinite(profile.minHydration) || !Number.isFinite(profile.maxHydration)
      || profile.minHydration < 0 || profile.maxHydration > 100
      || profile.minHydration > profile.maxHydration) fail("invalid_hydration_range");
    for (const field of ["plantingSeasons", "growingSeasons", "harvestSeasons"]) {
      const seasons = profile[field];
      // Missing, null, and empty lists all mean unrestricted seasons,
      // matching crop-season-cycle-service.mjs legacy compatibility.
      if (seasons !== undefined && seasons !== null) {
        if (!Array.isArray(seasons) || seasons.some(season => !CROP_SEASONS.includes(season))) fail("invalid_" + field);
        else if (new Set(seasons).size !== seasons.length) fail("duplicate_" + field);
      }
    }
    for (const field of ["nutrientDemand", "nutrientEffects"]) {
      const values = profile[field];
      if (!values || typeof values !== "object" || Array.isArray(values)) {
        fail("invalid_" + field);
        continue;
      }
      for (const [nutrient, value] of Object.entries(values)) {
        if (!CROP_NUTRIENTS.includes(nutrient) || !Number.isFinite(value)
          || (field === "nutrientDemand" && value < 0)) fail("invalid_" + field + "_" + nutrient);
      }
    }
    for (const field of ["seed", "harvest"]) {
      if (typeof profile[field] !== "string" || !/^tfc:[a-z0-9_]+$/.test(profile[field])) fail("invalid_" + field);
    }
    if (typeof profile.seed === "string" && /^tfc:[a-z0-9_]+$/.test(profile.seed)) {
      const previous = seenSeeds.get(profile.seed);
      if (previous) fail("duplicate_seed_" + previous);
      else seenSeeds.set(profile.seed, id);
    }
    for (const field of ["twoBlock", "requiresStick", "requiresWater", "spreading", "pickable"]) {
      if (profile[field] !== undefined && typeof profile[field] !== "boolean") fail("invalid_" + field);
    }
    if (profile.requiresStick === true && profile.twoBlock !== true) fail("stick_requires_twoBlock");
    if (profile.firstHarvestAge !== undefined && (!Number.isInteger(profile.firstHarvestAge) || profile.firstHarvestAge < 0 || profile.firstHarvestAge >= profile.growthStages || profile.pickable !== true)) fail("invalid_firstHarvestAge");
    if (profile.spreading === true && (typeof profile.fruitBlock !== "string" || !/^tfc:[a-z0-9_]+$/.test(profile.fruitBlock))) fail("invalid_fruitBlock");
    if (profile.spreading === true && typeof profile.fruitBlock === "string" && /^tfc:[a-z0-9_]+$/.test(profile.fruitBlock)) {
      const previous = seenFruitBlocks.get(profile.fruitBlock);
      if (previous) fail("duplicate_fruitBlock_" + previous);
      else seenFruitBlocks.set(profile.fruitBlock, id);
    }
    if (profile.spreading !== true && profile.fruitBlock !== undefined) fail("unexpected_fruitBlock");
    if (profile.spreading === true && profile.category !== "spreading_vegetable") fail("spreading_category_mismatch");
    if (profile.pickable === true && !["pickable_vegetable", "vegetable"].includes(profile.category)) fail("pickable_category_mismatch");
    if (profile.pickable === true && profile.twoBlock === true && profile.requiresStick !== true) fail("pickable_twoBlock_requiresStick");
    if (profile.pickable === true && profile.twoBlock === true) fail("pickable_cannot_be_twoBlock");
    if (profile.spreading === true && profile.pickable === true) fail("spreading_cannot_be_pickable");
  }
  return errors;
}
