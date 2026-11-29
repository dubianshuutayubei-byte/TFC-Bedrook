import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluateOfficialFaunaHabitat } from "../packs/behavior_pack/scripts/core/fauna-service.mjs";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const habitat=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/official-fauna-habitat-1.21x.json"),"utf8"));
const roster=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/fauna-roster.json"),"utf8"));
const byId=Object.fromEntries(habitat.species.map(x=>[x.id,x]));
test("official 1.21.x BuiltinFauna provides exact habitat data for all 78 fauna",()=>{
 assert.equal(habitat.source.version,"TerraFirmaCraft 1.21.1-4.2.16");
 assert.equal(habitat.source.tag,"v4.2.16");
 assert.equal(habitat.source.blobs["src/data/java/net/dries007/tfc/data/providers/BuiltinFauna.java"],"5290c4ef69ff7ba768406e2ee2157052c25ee4b2");
 assert.equal(habitat.source.blobs["src/main/java/net/dries007/tfc/common/entities/Faunas.java"],"5ac152295b832d0e6317539d9d714110f6515d76");
 assert.equal(habitat.source.blobs["src/main/java/net/dries007/tfc/world/placement/ClimatePlacement.java"],"3f3ba3826a584040cd40bac6bbebfcc454239e45");
 assert.equal(habitat.source.blobs["src/main/java/net/dries007/tfc/world/chunkdata/ChunkData.java"],"0420d41f6c9155cc2c2f7dda553997bc713937be");
 assert.equal(habitat.source.blobs["src/main/java/net/dries007/tfc/util/climate/OverworldClimateModel.java"],"ed0c53f52b87be990269476e333184db00d474eb");
 assert.equal(habitat.source.blobs["src/main/java/net/dries007/tfc/util/climate/ClimateModel.java"],"200efb9bb06e47eeb901dad0dec8eed2175a96cf");
 assert.equal(habitat.source.blobs["src/main/java/net/dries007/tfc/util/EnvironmentHelpers.java"],"61bc2c05873251d9f45e60a87fb18c4b8ac42c6a");
 assert.equal(habitat.source.blobs["src/main/java/net/dries007/tfc/world/TFCChunkGenerator.java"],"a325b293552dcdec15d91727ddb8facd8cdd39d9");
 assert.equal(habitat.source.blobs["src/main/java/net/dries007/tfc/world/chunkdata/RegionChunkDataGenerator.java"],"66606e74639f5552002443bbee5a3dffe779614b");
 assert.equal(habitat.count,78);
 assert.equal(habitat.species.length,78);
 assert.equal(new Set(habitat.species.map(x=>x.id)).size,78);
 assert.deepEqual(new Set(habitat.species.map(x=>x.id)),new Set(roster.species.map(x=>x.id)));
 for(const profile of habitat.species)assert.ok(profile.sourceExpression,profile.id+" must retain its exact Java builder expression");
});
test("camel armadillo bison turtle and seal habitats preserve official groundwater and temperature limits",()=>{
 assert.deepEqual([byId.dromedary_camel.maxGroundwater,byId.dromedary_camel.minTemperatureC],[100,-5]);
 assert.deepEqual([byId.bactrian_camel.maxGroundwater,byId.bactrian_camel.maxTemperatureC],[100,-5]);
 assert.deepEqual([byId.armadillo.minGroundwater,byId.armadillo.maxGroundwater,byId.armadillo.minTemperatureC],[100,400,12]);
 assert.deepEqual([byId.bison.minGroundwater,byId.bison.maxGroundwater,byId.bison.minTemperatureC,byId.bison.maxTemperatureC,byId.bison.maxForestDensity],[160,420,-10,15,2]);
 assert.deepEqual([byId.pond_turtle.minGroundwater,byId.pond_turtle.minTemperatureC],[200,5]);
 assert.deepEqual([byId.leopard_seal.minGroundwater,byId.leopard_seal.maxTemperatureC],[105,-9]);
});
test("all freshwater fish retain their seasonal window and ignore-rivers semantics",()=>{
 const fish=["bluegill","crappie","lake_trout","rainbow_trout","largemouth_bass","smallmouth_bass","salmon","arctic_char","northern_pike","peacock_bass","pacu","red_piranha","tilapia","spotted_gudgeon","muksun","burbot"];
 for(const id of fish){
  assert.equal(byId[id].ignoreRivers,true,id);
  assert.deepEqual(byId[id].months,["MAY","JUNE","JULY","AUGUST","SEPTEMBER","OCTOBER"],id);
 }
});
test("chance and deep-water constraints remain raw source values",()=>{
 assert.equal(byId.dolphin.chance,10);
 assert.equal(byId.orca.chance,10);
 assert.equal(byId.manatee.chance,10);
 assert.equal(byId.octopoteuthis.distanceBelowSeaLevel,40,"Java 1.21.x habitat profile overrides the legacy depth value");
 assert.equal(byId.octopoteuthis.maxBrightness,0);
});

test("derived habitat fields exactly match every retained Java builder expression",()=>{
 const argument=(expression,method)=>{
  const escaped=method.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  const match=expression.match(new RegExp("\\b"+escaped+"\\(([^)]*)\\)"));
  return match?match[1].split(",").map(value=>Number(value.trim())):null;
 };
 for(const profile of habitat.species){
  const expression=profile.sourceExpression;
  const temperature=argument(expression,"temperature");
  if(temperature)assert.deepEqual([profile.minTemperatureC,profile.maxTemperatureC],temperature,profile.id+" temperature()");
  for(const [method,key] of [["minTemperature","minTemperatureC"],["maxTemperature","maxTemperatureC"],["minGroundwater","minGroundwater"],["maxGroundwater","maxGroundwater"],["minForest","minForestDensity"],["maxForest","maxForestDensity"],["distanceBelowSeaLevel","distanceBelowSeaLevel"],["maxBrightness","maxBrightness"],["chance","chance"]]){
   const values=argument(expression,method);
   if(values)assert.equal(profile[key],values[0],profile.id+" "+method+"()");
  }
  const groundwater=argument(expression,"groundwater");
  if(groundwater)assert.deepEqual([profile.minGroundwater,profile.maxGroundwater],groundwater,profile.id+" groundwater()");
  assert.equal(Boolean(profile.ignoreRivers),expression.includes(".ignoreRivers()"),profile.id+" ignoreRivers()");
  assert.equal(Boolean(profile.fuzzy),expression.includes(".fuzzy()"),profile.id+" fuzzy()");
  if(expression.includes(".months(FRESHWATER_FISH_MONTHS)"))assert.deepEqual(profile.months,["MAY","JUNE","JULY","AUGUST","SEPTEMBER","OCTOBER"],profile.id+" months()");
 }
});

test("official ForestType density lookup covers all 29 Java forest types",()=>{
 const forest=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/official-forest-type-density-1.21x.json"),"utf8"));
 assert.equal(forest.source.version,"TerraFirmaCraft 1.21.1-4.2.16");
 assert.equal(forest.source.blob,"c8e1e6544b6660f66f44c741f5c560ca31fda84e");
 assert.equal(forest.count,29);
 assert.equal(forest.types.length,29);
 assert.equal(new Set(forest.types.map(x=>x.javaName)).size,29);
 for(const type of forest.types)assert.ok(type.density>=0&&type.density<=4,type.javaName);
 for(const profile of habitat.species){
  if(profile.minForestDensity!==undefined)assert.ok(profile.minForestDensity>=0&&profile.minForestDensity<=4,profile.id);
  if(profile.maxForestDensity!==undefined)assert.ok(profile.maxForestDensity>=0&&profile.maxForestDensity<=4,profile.id);
 }
});

test("all 29 official in-water fauna retain their exact placement and sea-depth constraints",()=>{
 const placement=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/official-fauna-spawn-profiles.json"),"utf8"));
 const water=placement.species.filter(entry=>entry.placement==="in_water");
 assert.equal(water.length,29);
 const marineDepthSpecies=[];
 for(const entry of water){
  const habitatProfile=byId[entry.id];
  assert.ok(habitatProfile,entry.id+" missing official 1.21.x habitat profile");
  const sourceDepth=habitatProfile.distanceBelowSeaLevel;
  if(sourceDepth!==undefined){
   marineDepthSpecies.push(entry.id);
   if(entry.id==="octopoteuthis")assert.equal(entry.distanceBelowSeaLevel,33,"legacy 3.2.26 spawn profile remains version-pinned");
  }else{
   assert.equal(entry.distanceBelowSeaLevel,undefined,entry.id+" must not gain an invented depth restriction");
  }
 }
 assert.ok(marineDepthSpecies.includes("octopoteuthis"));
 assert.equal(byId.octopoteuthis.distanceBelowSeaLevel,40);
 assert.equal(byId.isopod.distanceBelowSeaLevel,20);
 assert.equal(byId.squid.distanceBelowSeaLevel,15);
 assert.equal(byId.orca.distanceBelowSeaLevel,6);
 assert.equal(byId.dolphin.distanceBelowSeaLevel,6);
});

test("freshwater fish season and river-ignoring flags are preserved separately from marine depth rules",()=>{
 const freshwater=habitat.species.filter(profile=>profile.ignoreRivers===true);
 assert.equal(freshwater.length,16);
 for(const profile of freshwater){
  assert.deepEqual(profile.months,["MAY","JUNE","JULY","AUGUST","SEPTEMBER","OCTOBER"],profile.id);
  assert.equal(byId[profile.id].ignoreRivers,true);
 }
 for(const id of ["isopod","lobster","horseshoe_crab","cod","pufferfish","tropical_fish","jellyfish","orca","dolphin","manatee","squid","octopoteuthis"]){
  assert.notEqual(byId[id].ignoreRivers,true,id+" marine/deep-water habitat must not inherit freshwater seasonal semantics");
 }
});


test("official habitat evaluator treats empty strings, booleans, and non-finite measurements as missing",()=>{
 const profile={minTemperatureC:0,maxTemperatureC:30};
 for(const value of ["", "   ", true, false, NaN, Infinity, null]){
  const result=evaluateOfficialFaunaHabitat(profile,{temperatureC:value});
  assert.deepEqual(result.missing,["temperatureC"],String(value));
  assert.equal(result.suitable,false,String(value));
 }
});

test("official habitat evaluator accepts finite numeric strings without coercing booleans",()=>{
 const profile={minTemperatureC:0,maxTemperatureC:30};
 assert.equal(evaluateOfficialFaunaHabitat(profile,{temperatureC:"12.5"}).suitable,true);
 assert.deepEqual(evaluateOfficialFaunaHabitat(profile,{temperatureC:"-1"}).failures,["temperature_low"]);
});


test("official freshwater ignoreRivers profiles evaluate rainfall, not groundwater",()=>{
 const profile={minGroundwater:100,ignoreRivers:true};
 const result=evaluateOfficialFaunaHabitat(profile,{averageRainfall:150});
 assert.equal(result.waterMetric,"averageRainfall");
 assert.equal(result.suitable,true);
 assert.deepEqual(evaluateOfficialFaunaHabitat(profile,{averageGroundwater:400}).missing,["averageRainfall"]);
});

test("official non-ignoreRivers profiles require groundwater measurements",()=>{
 const profile={minGroundwater:100,ignoreRivers:false};
 const result=evaluateOfficialFaunaHabitat(profile,{averageRainfall:450});
 assert.equal(result.waterMetric,"averageGroundwater");
 assert.equal(result.suitable,false);
 assert.deepEqual(result.missing,["averageGroundwater"]);
 assert.equal(evaluateOfficialFaunaHabitat(profile,{averageGroundwater:90}).failures[0],"groundwater_low");
});
