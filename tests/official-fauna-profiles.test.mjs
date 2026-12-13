import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const db=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/official-fauna-profiles.json"),"utf8"));
const roster=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/fauna-roster.json"),"utf8"));
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
test("legacy official fauna climate database remains a 63-species subset of the 78-species target",()=>{
 assert.equal(db.species.length,63);
 assert.ok(db.species.every(x=>roster.species.some(y=>y.id===x.id)));
 assert.equal(new Set(db.species.map(x=>x.id)).size,63);
 for(const id of ["pond_turtle","leopard_seal","bison","dromedary_camel","bactrian_camel","armadillo","northern_pike","burbot","arctic_char","muksun","tilapia","spotted_gudgeon","peacock_bass","pacu","red_piranha"])assert.ok(!db.species.some(x=>x.id===id),id+" climate data must not be invented");
});
test("official fauna constraints preserve cold, aquatic depth and special brightness profiles",()=>{
 const byId=Object.fromEntries(db.species.map(x=>[x.id,x]));
 assert.equal(byId.yak.maxTemperatureC,-11);
 assert.equal(byId.polar_bear.maxTemperatureC,-10);
 assert.equal(byId.octopoteuthis.belowSeaLevel,33);
 assert.equal(byId.octopoteuthis.maxBrightness,0);
 assert.equal(byId.panda.fuzzy,true);
 assert.equal(byId.dolphin.chance,10);
});
test("missing official constraints remain unspecified rather than becoming zero",()=>{
 const rabbit=db.species.find(x=>x.id==="rabbit");
 assert.equal(Object.hasOwn(rabbit,"minTemperatureC"),false);
 assert.equal(Object.hasOwn(rabbit,"maxTemperatureC"),false);
});

test("all official fauna profiles include their exact official spawn placement",()=>{
 const profiles=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/official-fauna-profiles.json"),"utf8"));
 const spawn=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/fauna-spawn-types.json"),"utf8"));
 const expected=new Map(spawn.species.map(x=>[x.id,x]));
 for(const p of profiles.species){
  const source=expected.get(p.id);
  assert.ok(source, "missing official spawn source for "+p.id);
  assert.equal(p.placement,source.placement,p.id);
  assert.equal(p.heightmap,source.heightmap,p.id);
 }
 const legacyCounts={in_water:0,no_restrictions:0,on_ground:0};
 for(const p of profiles.species)legacyCounts[expected.get(p.id).placement]++;
 assert.deepEqual(profiles.spawnPlacementAudit.placementCounts,legacyCounts);
});

import { evaluateFaunaSpawn } from "../packs/behavior_pack/scripts/core/fauna-service.mjs";
test("official aquatic placement is enforced by the shared fauna spawn evaluator",()=>{
 const cod=db.species.find(x=>x.id==="cod");
 const valid=evaluateFaunaSpawn(cod,{inWater:true,onGround:false,temperatureC:10,belowSeaLevel:8},()=>0);
 assert.equal(valid.suitable,true);
 const invalid=evaluateFaunaSpawn(cod,{inWater:false,onGround:true,temperatureC:10,belowSeaLevel:8},()=>0);
 assert.equal(invalid.suitable,false);
 assert.ok(invalid.failures.includes("not_in_water"));
});
test("official terrestrial placement does not silently accept a water spawn point",()=>{
 const deer=db.species.find(x=>x.id==="deer");
 const result=evaluateFaunaSpawn(deer,{inWater:true,onGround:false,temperatureC:5,rainfall:250,forestType:"edge"},()=>0);
 assert.equal(result.suitable,false);
 assert.ok(result.failures.includes("not_on_ground"));
});


test("all 63 official fauna profiles resolve to a registered runtime animal profile",()=>{
 const start=runtime.indexOf("const ANIMAL_PROFILES={");
 const end=runtime.indexOf("\n};",start);
 assert.ok(start>=0&&end>start,"ANIMAL_PROFILES table must exist");
 const keys=[...runtime.slice(start,end).matchAll(/^[ ]*\"([^\"]+)\":[ { ]/gm)].map(match=>match[1]);
 const normalize=key=>key.replace(/^(?:tfc|minecraft):/,"").replace(/^tropicalfish$/,"tropical_fish");
 const runtimeSpecies=new Set(keys.map(normalize));
 const missing=db.species.map(profile=>profile.id).filter(id=>!runtimeSpecies.has(id));
 assert.deepEqual(missing,[],"official fauna missing runtime profiles: "+missing.join(", "));
});

test("every custom entity used by an official fauna runtime profile has entity and natural-spawn definitions",()=>{
 const start=runtime.indexOf("const ANIMAL_PROFILES={");
 const end=runtime.indexOf("\n};",start);
 const officialIds=new Set(db.species.map(profile=>profile.id));
 const customIds=[...runtime.slice(start,end).matchAll(/^[ ]*\"tfc:([^\"]+)\":[ { ]/gm)].map(match=>match[1]).filter(id=>officialIds.has(id));
 const missingEntities=customIds.filter(id=>!existsSync(join(root,"packs/behavior_pack/entities",id+".json")));
 const missingSpawnRules=customIds.filter(id=>!existsSync(join(root,"packs/behavior_pack/spawn_rules",id+".json")));
 assert.deepEqual(missingEntities,[],"custom fauna entity files missing: "+missingEntities.join(", "));
 assert.deepEqual(missingSpawnRules,[],"custom fauna spawn rules missing: "+missingSpawnRules.join(", "));
});
