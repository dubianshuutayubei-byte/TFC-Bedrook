import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateTemperatureC,
  calculateAmbientTemperatureC,
  getSeasonName,
  evaluateCropClimate,
  evaluateFaunaHabitat,
  normalizeHydration,
  getBiomeClimateProfile,
  calculateTfcAverageGroundwater,
  adjustTfcAverageTemperatureForElevation,
  adjustTfcRainVarianceForHemisphere,
  modifyTfcBaseGroundwaterForSurface,
  getTfcMonthTemperatureModifier,
  getTfcLatitudeRadians,
  isTfcNorthernHemisphere,
  calculateTfcMonthlyTemperatureC,
  calculateTfcSunBasedDayTime,
  calculateTfcDailyTemperatureOffset,
  calculateTfcTemperatureAtPosition,
  calculateTfcInstantRainfall,
  calculateTfcSeasonalRainfallFactor,
  calculateTfcAverageSeasonalRainfallFactor,
  calculateTfcInstantGroundwater,
  sampleTfcDailyTemperatureRandoms,
  sampleTfcRegionalClimate,
} from "../packs/behavior_pack/scripts/core/climate-service.mjs";

test("temperature follows season and elevation", () => {
  const winter = calculateTemperatureC({
    meanAnnualTempC: 10, seasonalAmplitudeC: 12, dayOfYear: 0,
  });
  const summer = calculateTemperatureC({
    meanAnnualTempC: 10, seasonalAmplitudeC: 12, dayOfYear: 48,
  });
  const highland = calculateTemperatureC({
    meanAnnualTempC: 10, seasonalAmplitudeC: 0, dayOfYear: 24, elevationM: 1000,
  });
  assert.equal(winter, -2);
  assert.equal(summer, 22);
  assert.equal(highland, 3.5);
});

test("crop climate distinguishes optimal, marginal and unsuitable", () => {
  const profile = {
    minTemperatureC: 5, maxTemperatureC: 25, temperatureWiggleC: 5,
    minHydration: 20, maxHydration: 80, hydrationWiggle: 0,
  };
  assert.equal(evaluateCropClimate(profile, { temperatureC: 15, hydration: 50 }).status, "optimal");
  assert.equal(evaluateCropClimate(profile, { temperatureC: 28, hydration: 50 }).status, "marginal");
  assert.equal(evaluateCropClimate(profile, { temperatureC: 31, hydration: 50 }).status, "unsuitable");
  assert.equal(evaluateCropClimate(profile, { temperatureC: 15, hydration: 90 }).status, "unsuitable");
});

test("fauna profile treats absent constraints as unconstrained", () => {
  assert.deepEqual(
    evaluateFaunaHabitat({}, { temperatureC: 12, rainfall: 300, belowSeaLevel: 0, brightness: 15 }),
    { suitable: true, failures: [] },
  );
});

test("fauna habitat reports all specified mismatches", () => {
  const result = evaluateFaunaHabitat(
    { minTemperatureC: 10, maxRainfall: 200, waterType: "fresh" },
    { temperatureC: 4, rainfall: 300, waterType: "salt" },
  );
  assert.deepEqual(result.failures, ["minTemperatureC", "maxRainfall", "waterType"]);
});

test("hydration is clamped to the normalized range", () => {
  assert.equal(normalizeHydration(-5), 0);
  assert.equal(normalizeHydration(45), 45);
  assert.equal(normalizeHydration(120), 100);
});

test("ambient temperature follows both season and day-night cycle", () => {
  const winterNight = calculateAmbientTemperatureC({
    meanAnnualTempC: 12, seasonalAmplitudeC: 14, dayOfYear: 0, timeOfDay: 0,
  });
  const winterNoon = calculateAmbientTemperatureC({
    meanAnnualTempC: 12, seasonalAmplitudeC: 14, dayOfYear: 0, timeOfDay: 12000,
  });
  const summerNoon = calculateAmbientTemperatureC({
    meanAnnualTempC: 12, seasonalAmplitudeC: 14, dayOfYear: 48, timeOfDay: 12000,
  });
  assert.equal(winterNight, -5);
  assert.equal(winterNoon, 1);
  assert.equal(summerNoon, 29);
  assert.throws(() => calculateAmbientTemperatureC({
    meanAnnualTempC: 12, dayOfYear: 0, timeOfDay: 25000,
  }), RangeError);
});

test("season labels align with day zero winter solstice", () => {
  assert.equal(getSeasonName(0), "冬");
  assert.equal(getSeasonName(24), "春");
  assert.equal(getSeasonName(48), "夏");
  assert.equal(getSeasonName(72), "秋");
  assert.equal(getSeasonName(96), "冬");
});

test("biome climate profiles distinguish tropical, arid and cold regions",()=>{
 assert.deepEqual(getBiomeClimateProfile("minecraft:jungle"),{meanAnnualTempC:24,seasonalAmplitudeC:8});
 assert.deepEqual(getBiomeClimateProfile("minecraft:desert"),{meanAnnualTempC:22,seasonalAmplitudeC:16});
 assert.deepEqual(getBiomeClimateProfile("minecraft:snowy_plains"),{meanAnnualTempC:-2,seasonalAmplitudeC:18});
 assert.deepEqual(getBiomeClimateProfile("minecraft:taiga"),{meanAnnualTempC:3,seasonalAmplitudeC:16});
 assert.deepEqual(getBiomeClimateProfile("minecraft:plains"),{meanAnnualTempC:12,seasonalAmplitudeC:14});
});

test("TFC 4.2.16 annual groundwater is capped base groundwater plus average rainfall", () => {
  assert.equal(calculateTfcAverageGroundwater(100, 250), 350);
  assert.equal(calculateTfcAverageGroundwater(400, 250), 500);
});

test("TFC 4.2.16 average temperature only cools above sea level", () => {
  assert.equal(adjustTfcAverageTemperatureForElevation(63, 12), 12);
  assert.equal(adjustTfcAverageTemperatureForElevation(73, 12), 12 - 10 * 0.16225);
  assert.equal(adjustTfcAverageTemperatureForElevation(200, 12), 12 - 17.822);
  assert.equal(adjustTfcAverageTemperatureForElevation(20, 12), 12);
});

test("TFC 4.2.16 rain variance flips by hemisphere unless absolute", () => {
  assert.equal(adjustTfcRainVarianceForHemisphere(-0.3, true), -0.3);
  assert.equal(adjustTfcRainVarianceForHemisphere(-0.3, false), 0.3);
  assert.equal(adjustTfcRainVarianceForHemisphere(-0.3, false, true), 0.3);
});

test("TFC 4.2.16 attenuates river groundwater using surface height", () => {
  assert.equal(modifyTfcBaseGroundwaterForSurface(73, 300), 300);
  assert.equal(modifyTfcBaseGroundwaterForSurface(80.5, 300), 150);
  assert.equal(modifyTfcBaseGroundwaterForSurface(88, 300), 0);
  assert.equal(modifyTfcBaseGroundwaterForSurface(100, 300), 0);
});

test("TFC monthly modifiers and hemisphere temperature wave match source formulas", () => {
  assert.equal(getTfcMonthTemperatureModifier(0), -1);
  assert.equal(getTfcMonthTemperatureModifier(48), 1);
  assert.ok(Math.abs(getTfcMonthTemperatureModifier(4) + 0.933) < 0.001);
  assert.equal(isTfcNorthernHemisphere(0, 20000), true);
  assert.equal(isTfcNorthernHemisphere(40000, 20000), false);
  assert.ok(Math.abs(getTfcLatitudeRadians(10000, 20000)) < 1e-10);
  assert.equal(calculateTfcMonthlyTemperatureC(0, 0, 20000), -9);
  assert.equal(calculateTfcMonthlyTemperatureC(40000, 0, 20000), 9);
  assert.equal(calculateTfcMonthlyTemperatureC(0, 48, 20000), 9);
});

test("TFC solar day time and daily temperature variation use solar position", () => {
  const year = 0.222;
  assert.equal(calculateTfcSunBasedDayTime(10000, 20000, year, 0.5), 6000);
  assert.equal(calculateTfcSunBasedDayTime(10000, 20000, year, 0), 18000);
  assert.ok(Math.abs(calculateTfcDailyTemperatureOffset({z:10000,temperatureScale:20000,fractionOfYear:year,fractionOfDay:0.5,randomA:0.5,randomB:0.5})) < 1e-8);
  assert.throws(() => calculateTfcDailyTemperatureOffset({z:0,temperatureScale:20000,fractionOfYear:0.2,fractionOfDay:0.2,randomA:1}), RangeError);
});

test("TFC position temperature attenuates seasonal and daily effects underground", () => {
  const base={averageSeaLevelTemperatureC:12,z:0,dayOfYear:0,fractionOfDay:0.5,randomA:0.5,randomB:0.5,temperatureScale:20000};
  assert.ok(Math.abs(calculateTfcTemperatureAtPosition({...base,y:63})-3) < 1e-8);
  assert.ok(Math.abs(calculateTfcTemperatureAtPosition({...base,y:0})-12) < 1e-8);
  assert.equal(calculateTfcTemperatureAtPosition({...base,y:-64}),15);
  assert.ok(calculateTfcTemperatureAtPosition({...base,y:31}) < 12);
});

test("TFC seasonal rainfall and instantaneous groundwater follow source triangle", () => {
  assert.equal(calculateTfcInstantRainfall(300,0,0.25),300);
  assert.equal(calculateTfcInstantRainfall(300,0.5,0.5),450);
  assert.equal(calculateTfcInstantGroundwater(100,300,0,0.25),400);
  assert.equal(calculateTfcInstantGroundwater(900,300,0,0.25),1000);
});

test("Bedrock daily climate randoms are stable and vary by day/location", () => {
  const first = sampleTfcDailyTemperatureRandoms(12, 3456);
  assert.deepEqual(sampleTfcDailyTemperatureRandoms(12, 3456), first);
  assert.notDeepEqual(sampleTfcDailyTemperatureRandoms(13, 3456), first);
  assert.notDeepEqual(sampleTfcDailyTemperatureRandoms(12, 3457), first);
  assert.ok(first.randomA >= 0 && first.randomA < 1);
  assert.ok(first.randomB >= 0 && first.randomB < 1);
});

test("TFC regional climate base gradients honor constant and scale settings", () => {
  const warm = sampleTfcRegionalClimate({x:0,z:0,temperatureScale:0,temperatureConstant:1,rainfallScale:0,rainfallConstant:-1,isLand:false,noiseEnabled:false});
  assert.ok(Math.abs(warm.temperatureC-28.220588235294116)<1e-10);
  assert.equal(warm.averageRainfall,0);
  const neutral = sampleTfcRegionalClimate({x:0,z:0,temperatureScale:0,temperatureConstant:0,rainfallScale:0,rainfallConstant:0,isLand:false,noiseEnabled:false});
  assert.equal(neutral.temperatureC,5);
  assert.equal(neutral.averageRainfall,263.75);
});

test("TFC regional climate is deterministic and coastal bias modifies climate", () => {
  const nearCoast = sampleTfcRegionalClimate({x:12000,z:5000,seed:42,distanceToEdge:0,distanceToOcean:0,distanceToWestCoast:40,isLand:true,noiseEnabled:false});
  const interior = sampleTfcRegionalClimate({x:12000,z:5000,seed:42,distanceToEdge:6,distanceToOcean:6,distanceToWestCoast:40,isLand:true,noiseEnabled:false});
  assert.deepEqual(sampleTfcRegionalClimate({x:12000,z:5000,seed:42,distanceToEdge:0,distanceToOcean:0,distanceToWestCoast:40,isLand:true,noiseEnabled:false}),nearCoast);
  assert.equal(nearCoast.coastalBias,0);
  assert.equal(interior.coastalBias,1);
  assert.ok(nearCoast.temperatureC<interior.temperatureC);
  assert.ok(nearCoast.averageRainfall>interior.averageRainfall);
  assert.ok(nearCoast.rainfallVariance<interior.rainfallVariance);
});

test("TFC regional climate rejects invalid scales and coordinates", () => {
  assert.throws(() => sampleTfcRegionalClimate({x:0,z:0,temperatureScale:-1}), RangeError);
  assert.throws(() => sampleTfcRegionalClimate({x:NaN,z:0}), TypeError);
});


test("TFC average groundwater follows the 4.2.16 source formula and cap",()=>{
 assert.equal(calculateTfcAverageGroundwater(80,120),200);
 assert.equal(calculateTfcAverageGroundwater(450,100),500);
 assert.equal(calculateTfcAverageGroundwater(0,0),0);
});

test("TFC base groundwater surface attenuation matches sea-level transition",()=>{
 assert.equal(modifyTfcBaseGroundwaterForSurface(73,200),200);
 assert.equal(modifyTfcBaseGroundwaterForSurface(80.5,200),100);
 assert.equal(modifyTfcBaseGroundwaterForSurface(88,200),0);
 assert.equal(modifyTfcBaseGroundwaterForSurface(100,200),0);
});

test("TFC instant groundwater clamps seasonal water to its source range",()=>{
 assert.equal(calculateTfcInstantGroundwater(100,0,0,0),100);
 assert.equal(calculateTfcInstantGroundwater(1000,500,1,0),1000);
 assert.equal(calculateTfcInstantGroundwater(0,0,0,0),0);
});

test("regional climate sampler exposes its approximation and deterministic outputs",()=>{
 const input={x:12000,z:-8000,seed:12345};
 const a=sampleTfcRegionalClimate(input),b=sampleTfcRegionalClimate(input);
 assert.deepEqual(a,b);
 assert.equal(a.noiseModel,"bedrock_value_noise_approximation");
 assert.ok(a.averageRainfall>=0&&a.averageRainfall<=500);
 assert.ok(a.rainfallVariance>=-1&&a.rainfallVariance<=1);
 assert.ok(Number.isFinite(a.temperatureC));
});


test("seasonal rainfall follows the TFC 96-day cycle and reverses between hemispheres",()=>{
 assert.equal(calculateTfcSeasonalRainfallFactor(0.25,0,true),0.75);
 assert.equal(calculateTfcSeasonalRainfallFactor(0.25,0.5,true),1.25);
 assert.equal(calculateTfcSeasonalRainfallFactor(0.25,0,false),1.25);
 assert.equal(calculateTfcSeasonalRainfallFactor(0.25,0.5,false),0.75);
 assert.equal(calculateTfcSeasonalRainfallFactor(0,0.25,true),1);
 assert.throws(()=>calculateTfcSeasonalRainfallFactor(1.1,0.5,true),RangeError);
 assert.throws(()=>calculateTfcSeasonalRainfallFactor(0.2,1.1,true),RangeError);
});

test("seasonal rainfall interval averages preserve annual mean across full cycles",()=>{
 assert.equal(calculateTfcAverageSeasonalRainfallFactor(0.25,0,96,true),1);
 assert.equal(calculateTfcAverageSeasonalRainfallFactor(0.25,0,192,false),1);
 assert.equal(calculateTfcAverageSeasonalRainfallFactor(0.25,12,0,true),calculateTfcSeasonalRainfallFactor(0.25,12/96,true));
 const dryQuarter=calculateTfcAverageSeasonalRainfallFactor(0.25,0,24,true);
 const wetQuarter=calculateTfcAverageSeasonalRainfallFactor(0.25,24,24,true);
 assert.ok(dryQuarter<1);
 assert.ok(wetQuarter>1);
 assert.ok(Math.abs((dryQuarter+wetQuarter)/2-1)<0.02);
});

test("seasonal rainfall averages retain partial days after one or more complete years",()=>{
 const partial100=calculateTfcAverageSeasonalRainfallFactor(0.25,10,4,true);
 assert.ok(Math.abs(calculateTfcAverageSeasonalRainfallFactor(0.25,10,100,true)-(96+4*partial100)/100)<1e-12);
 const partial200=calculateTfcAverageSeasonalRainfallFactor(0.25,10,8,false);
 assert.ok(Math.abs(calculateTfcAverageSeasonalRainfallFactor(0.25,10,200,false)-(192+8*partial200)/200)<1e-12);
});


test("custom TFC biomes use representative regional climate families instead of the plains fallback",()=>{
 assert.deepEqual(getBiomeClimateProfile("tfc:collisional_mountains"),getBiomeClimateProfile("minecraft:stony_peaks"));
 assert.deepEqual(getBiomeClimateProfile("tfc:old_mountains"),getBiomeClimateProfile("minecraft:windswept_forest"));
 assert.deepEqual(getBiomeClimateProfile("tfc:rolling_hills"),getBiomeClimateProfile("minecraft:forest"));
 assert.deepEqual(getBiomeClimateProfile("tfc:highlands"),getBiomeClimateProfile("minecraft:meadow"));
 assert.deepEqual(getBiomeClimateProfile("tfc:plateau"),getBiomeClimateProfile("minecraft:savanna_plateau"));
 assert.deepEqual(getBiomeClimateProfile("tfc:mountains"),getBiomeClimateProfile("minecraft:stony_peaks"));
 assert.deepEqual(getBiomeClimateProfile("tfc:glaciated_mountains"),getBiomeClimateProfile("minecraft:frozen_peaks"));
 assert.deepEqual(getBiomeClimateProfile("tfc:river"),getBiomeClimateProfile("minecraft:river"));
 assert.notDeepEqual(getBiomeClimateProfile("tfc:plateau"),getBiomeClimateProfile("minecraft:plains"));
 assert.notDeepEqual(getBiomeClimateProfile("tfc:glaciated_mountains"),getBiomeClimateProfile("minecraft:plains"));
});
