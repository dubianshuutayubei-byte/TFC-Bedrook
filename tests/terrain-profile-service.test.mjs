import test from "node:test";
import assert from "node:assert/strict";
import { sampleTerrainProfile, classifyTerrainSample } from "../packs/behavior_pack/scripts/core/terrain-profile-service.mjs";
import { sampleTfcRegionEnvironment } from "../packs/behavior_pack/scripts/core/region-environment-service.mjs";

test("terrain profile sampling is deterministic for a fixed seed", () => {
  assert.deepEqual(sampleTerrainProfile(120, -340, { seed: 42 }), sampleTerrainProfile(120, -340, { seed: 42 }));
});

test("terrain sampler returns finite terrain fields in their expected ranges", () => {
  const sample = sampleTerrainProfile(0, 0);
  for (const key of ["elevation", "continentalness", "ruggedness", "detail", "valleyStrength", "riverStrength", "slopeProxy"]) {
    assert.ok(Number.isFinite(sample[key]), key);
  }
  for (const key of ["continentalness", "ruggedness", "valleyStrength", "riverStrength", "slopeProxy"]) {
    assert.ok(sample[key] >= 0 && sample[key] <= 1, key);
  }
});

test("smooth noise changes continuously across adjacent world coordinates", () => {
  const a = sampleTerrainProfile(320, 640, { seed: 7 });
  const b = sampleTerrainProfile(321, 640, { seed: 7 });
  assert.ok(Math.abs(a.elevation - b.elevation) < 2.5);
});

test("terrain sample classification returns a supported landform", () => {
  const sample = sampleTerrainProfile(10, 10);
  assert.ok(["ocean", "coast", "river", "valley", "mountain", "highlands", "hills", "plains"].includes(classifyTerrainSample(sample)));
});


const regionContext={isLand:true,distanceToEdge:8,distanceToOcean:12,distanceToWestCoast:20};

test("combined regional environment couples terrain elevation with climate",()=>{
 const result=sampleTfcRegionEnvironment(12000,-8000,{geographicContext:regionContext,startingGroundwater:180});
 assert.ok(Number.isFinite(result.terrain.elevation));
 assert.ok(Number.isFinite(result.climate.averageTemperatureC));
 assert.ok(Number.isFinite(result.climate.averageGroundwater));
 assert.equal(result.provenance.worldGenerationConnected,false);
 assert.equal(result.provenance.groundwater,"source_formula_from_explicit_starting_groundwater");
});

test("combined regional environment leaves groundwater unknown without an explicit base",()=>{
 const result=sampleTfcRegionEnvironment(12000,-8000,{geographicContext:regionContext});
 assert.equal(result.climate.averageGroundwater,null);
 assert.equal(result.provenance.groundwater,"unknown_starting_groundwater");
});

test("combined regional environment rejects missing geographic inputs instead of guessing",()=>{
 assert.throws(()=>sampleTfcRegionEnvironment(0,0),/geographicContext is required/);
 assert.throws(()=>sampleTfcRegionEnvironment(0,0,{geographicContext:{isLand:true}}),/distanceToEdge is required/);
 assert.throws(()=>sampleTfcRegionEnvironment(0,0,{geographicContext:{...regionContext,distanceToOcean:""}}),/distanceToOcean must be a finite number/);
});


test("regional environment adds deterministic TFC rock strata for explicit land and uplift context",()=>{
 const options={geographicContext:regionContext,geologyContext:{neighborhood:[{dx:1,dz:0,mountain:true}],layerCount:4,layerThickness:32}};
 const a=sampleTfcRegionEnvironment(800,-1200,options);
 const b=sampleTfcRegionEnvironment(800,-1200,options);
 assert.equal(a.geology.regionType,"uplift");
 assert.deepEqual(a.geology,b.geology);
 assert.equal(a.geology.layers.length,4);
 assert.equal(a.geology.layers[0].minDepth,0);
 assert.equal(a.geology.layers[1].minDepth,a.geology.layers[0].maxDepth+1);
 assert.ok(a.geology.layers[0].blockId.startsWith("tfc:rock/raw/"));
});

test("regional environment selects ocean-floor strata without inferring volcanic or uplift features",()=>{
 const result=sampleTfcRegionEnvironment(20,30,{geographicContext:{...regionContext,isLand:false}});
 assert.equal(result.geology.regionType,"ocean_floor");
 assert.equal(result.geology.layers[0].category,"igneous_extrusive");
});
