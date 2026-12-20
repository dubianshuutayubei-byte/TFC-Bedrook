import test from "node:test";
import assert from "node:assert/strict";
import {
  createWeatherHistoryLedger,
  deserializeWeatherHistoryLedger,
  serializeWeatherHistoryLedger,
  seedWeatherStream,
  recordWeatherTransition,
  integrateWeatherRainfall,
  WEATHER_HISTORY_MAX_TRANSITIONS,
  WEATHER_HISTORY_MAX_SERIALIZED_LENGTH,
} from "../packs/behavior_pack/scripts/core/weather-history-service.mjs";

test("weather ledger seeds and round-trips dimension-isolated streams", () => {
  let ledger = createWeatherHistoryLedger();
  ledger = seedWeatherStream(ledger, "overworld", 1000, "clear");
  ledger = seedWeatherStream(ledger, "nether", 1000, "rain");
  const restored = deserializeWeatherHistoryLedger(serializeWeatherHistoryLedger(ledger));
  assert.equal(restored.streams.overworld.baselineWeather, "clear");
  assert.equal(restored.streams.nether.baselineWeather, "rain");
  assert.equal(restored.streams.overworld.transitions.length, 0);
});

test("weather transition integration splits rainfall at exact boundaries", () => {
  let ledger = seedWeatherStream(createWeatherHistoryLedger(), "overworld", 0, "clear");
  ledger = recordWeatherTransition(ledger, "overworld", 1000, "rain");
  ledger = recordWeatherTransition(ledger, "overworld", 3000, "clear");
  ledger = recordWeatherTransition(ledger, "overworld", 4000, "thunder");
  const result = integrateWeatherRainfall(ledger, "overworld", 0, 6000);
  assert.equal(result.rainfallMm, 3.2);
  assert.equal(result.coveredTicks, 6000);
  assert.equal(result.uncoveredTicks, 0);
});

test("rainfall integration applies seasonal factor independently to each wet segment", () => {
  let ledger = seedWeatherStream(createWeatherHistoryLedger(), "overworld", 0, "rain");
  ledger = recordWeatherTransition(ledger, "overworld", 2000, "clear");
  ledger = recordWeatherTransition(ledger, "overworld", 4000, "rain");
  const result = integrateWeatherRainfall(ledger, "overworld", 0, 6000, {
    seasonalAverageFactor: (start, end) => start === 0 ? 0.5 : 1.5,
  });
  assert.equal(result.rainfallMm, 3.2);
});

test("history before coverage is reported as unknown and receives no rainfall", () => {
  let ledger = seedWeatherStream(createWeatherHistoryLedger(), "overworld", 5000, "rain");
  const result = integrateWeatherRainfall(ledger, "overworld", 0, 7000);
  assert.equal(result.rainfallMm, 1.6);
  assert.equal(result.coveredTicks, 2000);
  assert.equal(result.uncoveredTicks, 5000);
});

test("pruning advances the baseline without losing continuity", () => {
  let ledger = seedWeatherStream(createWeatherHistoryLedger(), "overworld", 0, "clear");
  for (let i = 1; i <= WEATHER_HISTORY_MAX_TRANSITIONS + 3; i++) {
    ledger = recordWeatherTransition(ledger, "overworld", i * 1000, i % 2 ? "rain" : "clear");
  }
  const stream = ledger.streams.overworld;
  assert.equal(stream.transitions.length, WEATHER_HISTORY_MAX_TRANSITIONS);
  assert.equal(stream.baselineTick, 3000);
  assert.equal(stream.baselineWeather, "rain");
  assert.equal(stream.coverageStartTick, 3000);
  const result = integrateWeatherRainfall(ledger, "overworld", 3000, (WEATHER_HISTORY_MAX_TRANSITIONS + 4) * 1000);
  assert.ok(result.rainfallMm > 0);
  assert.equal(result.uncoveredTicks, 0);
});

test("duplicate, same-tick, and backward transitions are deterministic", () => {
  let ledger = seedWeatherStream(createWeatherHistoryLedger(), "overworld", 100, "clear");
  ledger = recordWeatherTransition(ledger, "overworld", 200, "rain");
  ledger = recordWeatherTransition(ledger, "overworld", 200, "thunder");
  ledger = recordWeatherTransition(ledger, "overworld", 150, "clear");
  ledger = recordWeatherTransition(ledger, "overworld", 300, "thunder");
  assert.deepEqual(ledger.streams.overworld.transitions, [{ tick: 200, weather: "thunder" }]);
});

test("missing dimensions, malformed JSON, and invalid transitions fail safely", () => {
  assert.throws(() => deserializeWeatherHistoryLedger("{"), SyntaxError);
  assert.throws(() => deserializeWeatherHistoryLedger('{"schemaVersion":2,"streams":{}}'), TypeError);
  assert.throws(() => seedWeatherStream(createWeatherHistoryLedger(), "overworld", -1, "rain"), TypeError);
  assert.throws(() => recordWeatherTransition(createWeatherHistoryLedger(), "overworld", 1, "snow"), TypeError);
  assert.deepEqual(integrateWeatherRainfall(createWeatherHistoryLedger(), "overworld", 0, 1000), {
    rainfallMm: 0, coveredTicks: 0, uncoveredTicks: 1000,
  });
});

test("replaying an identical transition does not duplicate history or rainfall", () => {
  let ledger = seedWeatherStream(createWeatherHistoryLedger(), "overworld", 0, "clear");
  ledger = recordWeatherTransition(ledger, "overworld", 1000, "rain");
  const replay = recordWeatherTransition(ledger, "overworld", 1000, "rain");
  assert.deepEqual(replay, ledger);
  assert.equal(integrateWeatherRainfall(replay, "overworld", 0, 2000).rainfallMm, 0.8);
});


test("weather ledger accepts only the three Bedrock dimensions", () => {
  assert.throws(() => seedWeatherStream(createWeatherHistoryLedger(), "custom_dimension", 0, "clear"), TypeError);
  assert.throws(() => createWeatherHistoryLedger({ "minecraft:custom": {
    baselineTick: 0, baselineWeather: "clear", coverageStartTick: 0, transitions: [],
  }}), TypeError);
  const ledger = seedWeatherStream(createWeatherHistoryLedger(), "minecraft:overworld", 0, "clear");
  assert.ok(ledger.streams.overworld);
});

test("serialized weather ledger has an explicit storage-size ceiling", () => {
  const ledger = seedWeatherStream(createWeatherHistoryLedger(), "overworld", 0, "clear");
  const serialized = serializeWeatherHistoryLedger(ledger);
  assert.ok(serialized.length <= WEATHER_HISTORY_MAX_SERIALIZED_LENGTH);
  assert.throws(() => serializeWeatherHistoryLedger({ streams: {
    overworld: {
      baselineTick: 0, baselineWeather: "clear", coverageStartTick: 0,
      transitions: Array.from({ length: WEATHER_HISTORY_MAX_TRANSITIONS }, (_, i) => ({
        tick: (i + 1) * 1000, weather: "rain",
      })),
    },
    nether: {
      baselineTick: 0, baselineWeather: "clear", coverageStartTick: 0,
      transitions: Array.from({ length: WEATHER_HISTORY_MAX_TRANSITIONS }, (_, i) => ({
        tick: (i + 1) * 1000, weather: "rain",
      })),
    },
    the_end: {
      baselineTick: 0, baselineWeather: "clear", coverageStartTick: 0,
      transitions: Array.from({ length: WEATHER_HISTORY_MAX_TRANSITIONS }, (_, i) => ({
        tick: (i + 1) * 1000, weather: "rain",
      })),
    },
  }}), RangeError);
});
