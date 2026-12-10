// Exact TFC 1.21.x climate_range/plant values. Temperature is °C; hydration is TFC's 0..100 climate scale.
export const FRUIT_PLANT_CLIMATE_PROFILES = Object.freeze({
  "banana": {
    "minTemperatureC": 9.8,
    "maxTemperatureC": 41.2,
    "minHydration": 25
  },
  "cranberry": {
    "minTemperatureC": -15.4,
    "maxTemperatureC": 9.8,
    "minHydration": 25
  },
  "blackberry": {
    "minTemperatureC": -6.4,
    "maxTemperatureC": 20.6,
    "minHydration": 17
  },
  "raspberry": {
    "minTemperatureC": -11.8,
    "maxTemperatureC": 15.2,
    "minHydration": 15,
    "maxHydration": 95
  },
  "blueberry": {
    "minTemperatureC": -10,
    "maxTemperatureC": 9.8,
    "minHydration": 12,
    "maxHydration": 90
  },
  "elderberry": {
    "minTemperatureC": -6.4,
    "maxTemperatureC": 17,
    "minHydration": 9,
    "maxHydration": 85
  },
  "snowberry": {
    "minTemperatureC": -11.8,
    "maxTemperatureC": 6.2,
    "minHydration": 17
  },
  "bunchberry": {
    "minTemperatureC": -15.4,
    "maxTemperatureC": 2.6,
    "minHydration": 25
  },
  "gooseberry": {
    "minTemperatureC": -8.2,
    "maxTemperatureC": 13.4,
    "minHydration": 17
  },
  "cloudberry": {
    "minTemperatureC": -15.4,
    "maxTemperatureC": 8,
    "minHydration": 5,
    "maxHydration": 80
  },
  "strawberry": {
    "minTemperatureC": -2.8,
    "maxTemperatureC": 18.8,
    "minHydration": 11,
    "maxHydration": 90
  },
  "wintergreen_berry": {
    "minTemperatureC": -10,
    "maxTemperatureC": 8,
    "minHydration": 7,
    "maxHydration": 85
  },
  "cherry": {
    "minTemperatureC": -6.4,
    "maxTemperatureC": 15.2,
    "minHydration": 7,
    "maxHydration": 80
  },
  "green_apple": {
    "minTemperatureC": -11.8,
    "maxTemperatureC": 11.6,
    "minHydration": 10,
    "maxHydration": 75
  },
  "lemon": {
    "minTemperatureC": 6.2,
    "maxTemperatureC": 26,
    "minHydration": 19,
    "maxHydration": 95
  },
  "olive": {
    "minTemperatureC": 0.8,
    "maxTemperatureC": 24.2,
    "minHydration": 22,
    "maxHydration": 95
  },
  "orange": {
    "minTemperatureC": 8,
    "maxTemperatureC": 41.2,
    "minHydration": 27
  },
  "peach": {
    "minTemperatureC": -4.6,
    "maxTemperatureC": 17,
    "minHydration": 15,
    "maxHydration": 95
  },
  "plum": {
    "minTemperatureC": -8.2,
    "maxTemperatureC": 13.4,
    "minHydration": 9,
    "maxHydration": 75
  },
  "red_apple": {
    "minTemperatureC": -11.8,
    "maxTemperatureC": 11.6,
    "minHydration": 16,
    "maxHydration": 75
  }
});

// Freeze nested species records; the catalogue-level freeze is shallow.
for (const profile of Object.values(FRUIT_PLANT_CLIMATE_PROFILES)) Object.freeze(profile);

export function evaluateFruitPlantClimate(plantId, { temperatureC, hydration }) {
  const profile = FRUIT_PLANT_CLIMATE_PROFILES[String(plantId ?? "")];
  if (!profile || !Number.isFinite(temperatureC) || !Number.isFinite(hydration)) {
    return { suitable: false, reasons: ["missing_profile_or_climate"] };
  }
  if (hydration < 0 || hydration > 100) {
    return { suitable: false, reasons: ["invalid_hydration"] };
  }
  const reasons = [];
  if (temperatureC < profile.minTemperatureC) reasons.push("minTemperatureC");
  if (temperatureC > profile.maxTemperatureC) reasons.push("maxTemperatureC");
  if (hydration < profile.minHydration) reasons.push("minHydration");
  if (profile.maxHydration !== undefined && hydration > profile.maxHydration) reasons.push("maxHydration");
  return { suitable: reasons.length === 0, reasons };
}
