const MAX_TRANSITIONS = 128;
const MAX_SERIALIZED_LENGTH = 65536;
const VALID_DIMENSIONS = new Set(["overworld", "nether", "the_end"]);
const VALID_WEATHER = new Set(["clear", "rain", "thunder"]);

function finiteTick(value, name) {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
    throw new TypeError(name + " must be a non-negative safe integer tick");
  }
  return value;
}

function dimensionValue(value) {
  const dimension = String(value ?? "").trim().toLowerCase().replace(/^minecraft:/, "");
  if (!VALID_DIMENSIONS.has(dimension)) throw new TypeError("dimension must be overworld, nether, or the_end");
  return dimension;
}

function weatherValue(value) {
  const valueString = String(value ?? "").trim().toLowerCase();
  if (valueString.includes("thunder")) return "thunder";
  if (valueString.includes("rain")) return "rain";
  if (valueString.includes("clear")) return "clear";
  throw new TypeError("weather must be clear, rain, or thunder");
}

function normalizeStream(stream) {
  if (!stream || typeof stream !== "object" || Array.isArray(stream)) throw new TypeError("weather stream must be an object");
  const baselineTick = finiteTick(stream.baselineTick, "baselineTick");
  const baselineWeather = weatherValue(stream.baselineWeather);
  const coverageStartTick = finiteTick(stream.coverageStartTick, "coverageStartTick");
  if (coverageStartTick > baselineTick) throw new RangeError("coverageStartTick cannot exceed baselineTick");
  if (!Array.isArray(stream.transitions) || stream.transitions.length > MAX_TRANSITIONS) throw new RangeError("invalid weather transitions");
  let previousTick = baselineTick;
  const transitions = stream.transitions.map((entry, index) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new TypeError("invalid weather transition at " + index);
    const tick = finiteTick(entry.tick, "transition.tick");
    const weather = weatherValue(entry.weather);
    if (tick <= previousTick) throw new RangeError("weather transitions must be strictly increasing");
    previousTick = tick;
    return { tick, weather };
  });
  return { baselineTick, baselineWeather, coverageStartTick, transitions };
}

export function createWeatherHistoryLedger(initialStreams = {}) {
  const streams = {};
  for (const [dimension, stream] of Object.entries(initialStreams)) {
    const key = dimensionValue(dimension);
    streams[key] = normalizeStream(stream);
  }
  return { schemaVersion: 1, streams };
}

export function deserializeWeatherHistoryLedger(raw) {
  if (typeof raw !== "string" || raw.length === 0) return createWeatherHistoryLedger();
  const parsed = JSON.parse(raw);
  if (!parsed || parsed.schemaVersion !== 1 || !parsed.streams || typeof parsed.streams !== "object" || Array.isArray(parsed.streams)) {
    throw new TypeError("unsupported weather ledger schema");
  }
  return createWeatherHistoryLedger(parsed.streams);
}

export function serializeWeatherHistoryLedger(ledger) {
  const normalized = createWeatherHistoryLedger(ledger?.streams ?? {});
  const serialized = JSON.stringify(normalized);
  if (serialized.length > MAX_SERIALIZED_LENGTH) throw new RangeError("weather ledger exceeds the safe serialized size");
  return serialized;
}

export function seedWeatherStream(ledgerInput, dimension, tickInput, weatherInput) {
  const ledger = createWeatherHistoryLedger(ledgerInput?.streams ?? {});
  const key = dimensionValue(dimension);
  const tick = finiteTick(tickInput, "tick");
  ledger.streams[key] = {
    baselineTick: tick,
    baselineWeather: weatherValue(weatherInput),
    coverageStartTick: tick,
    transitions: [],
  };
  return ledger;
}

export function recordWeatherTransition(ledgerInput, dimension, tickInput, weatherInput) {
  const ledger = createWeatherHistoryLedger(ledgerInput?.streams ?? {});
  const key = String(dimension ?? "").trim().toLowerCase();
  if (!key) throw new TypeError("dimension is required");
  const tick = finiteTick(tickInput, "tick");
  const weather = weatherValue(weatherInput);
  const current = ledger.streams[key];
  if (!current) return seedWeatherStream(ledger, key, tick, weather);
  const lastTransition = current.transitions[current.transitions.length - 1];
  const lastTick = lastTransition?.tick ?? current.baselineTick;
  if (tick < lastTick) return ledger;
  if (tick === lastTick) {
    if (current.transitions.length) current.transitions[current.transitions.length - 1] = { tick, weather };
    else current.baselineWeather = weather;
    return ledger;
  }
  const previousWeather = lastTransition?.weather ?? current.baselineWeather;
  if (weather === previousWeather) return ledger;
  current.transitions.push({ tick, weather });
  while (current.transitions.length > MAX_TRANSITIONS) {
    const removed = current.transitions.shift();
    current.baselineTick = removed.tick;
    current.baselineWeather = removed.weather;
    current.coverageStartTick = Math.max(current.coverageStartTick, removed.tick);
  }
  return ledger;
}

/**
 * Integrate only the known portion of [startTick,endTick). Unknown time before
 * coverageStartTick is returned separately and receives no rainfall.
 * rainfallScalePerHour preserves the existing Bedrook rainfall scale.
 */
export function integrateWeatherRainfall(ledgerInput, dimension, startTickInput, endTickInput, {
  rainfallScalePerHour = 0.8,
  regionalMultiplier = 1,
  seasonalAverageFactor = () => 1,
} = {}) {
  const startTick = finiteTick(startTickInput, "startTick");
  const endTick = finiteTick(endTickInput, "endTick");
  if (endTick < startTick) throw new RangeError("endTick cannot precede startTick");
  if (typeof seasonalAverageFactor !== "function") throw new TypeError("seasonalAverageFactor must be a function");
  const scale = Number(rainfallScalePerHour), multiplier = Number(regionalMultiplier);
  if (!Number.isFinite(scale) || scale < 0 || !Number.isFinite(multiplier) || multiplier < 0) throw new RangeError("rainfall scales must be non-negative finite numbers");
  const ledger = createWeatherHistoryLedger(ledgerInput?.streams ?? {});
  const stream = ledger.streams[dimensionValue(dimension)];
  if (!stream || endTick <= stream.coverageStartTick || endTick <= startTick) {
    return { rainfallMm: 0, coveredTicks: 0, uncoveredTicks: endTick - startTick };
  }
  const coveredStart = Math.max(startTick, stream.coverageStartTick, stream.baselineTick);
  const coveredEnd = endTick;
  if (coveredEnd <= coveredStart) return { rainfallMm: 0, coveredTicks: 0, uncoveredTicks: endTick - startTick };
  let weather = stream.baselineWeather;
  for (const transition of stream.transitions) {
    if (transition.tick <= coveredStart) weather = transition.weather;
    else break;
  }
  const points = stream.transitions.filter(entry => entry.tick > coveredStart && entry.tick < coveredEnd);
  points.push({ tick: coveredEnd, weather: null });
  let cursor = coveredStart, rainfallMm = 0;
  for (const point of points) {
    const segmentTicks = point.tick - cursor;
    if (weather === "rain" || weather === "thunder") {
      const hours = segmentTicks / 1000;
      const seasonalFactor = Number(seasonalAverageFactor(cursor, point.tick));
      if (!Number.isFinite(seasonalFactor) || seasonalFactor < 0) throw new RangeError("seasonal factor must be non-negative and finite");
      rainfallMm += scale * hours * seasonalFactor * multiplier;
    }
    cursor = point.tick;
    if (point.weather !== null) weather = point.weather;
  }
  return {
    rainfallMm,
    coveredTicks: coveredEnd - coveredStart,
    uncoveredTicks: (endTick - startTick) - (coveredEnd - coveredStart),
  };
}

export const WEATHER_HISTORY_MAX_TRANSITIONS = MAX_TRANSITIONS;
export const WEATHER_HISTORY_MAX_SERIALIZED_LENGTH = MAX_SERIALIZED_LENGTH;
