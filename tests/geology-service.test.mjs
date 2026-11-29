import test from "node:test";
import assert from "node:assert/strict";
import { selectRockLayer, evaluateOreProspecting, classifyTerrain, evaluateOreVeinPlacement, evaluateOreVeinInRockColumn, evaluateOreVeinBlockCandidate, resolveOreVeinBlockPlacement, chooseOreReplacementBlock, getOreVeinProfiles, getEligibleOreVeinProfiles, getProspectingOreBlockMap } from "../packs/behavior_pack/scripts/core/geology-service.mjs";
import { createOreVeinShape, sampleOreVeinPlacementChance } from "../packs/behavior_pack/scripts/core/ore-vein-geometry.mjs";

test("rock layer is selected by depth", () => {
  assert.equal(selectRockLayer({ layers: [{ minDepth: 0, maxDepth: 10, rock: "granite" }] }, 5), "granite");
});
test("prospecting respects host rock and vein radius", () => {
  const vein = { hostRock: "granite", radius: 10, abundance: 80 };
  assert.equal(evaluateOreProspecting(vein, { rock: "diorite", distance: 2 }).found, false);
  assert.equal(evaluateOreProspecting(vein, { rock: "granite", distance: 2 }).found, true);
  assert.equal(evaluateOreProspecting(vein, { rock: "granite", distance: 30 }).found, false);
});
test("terrain classification separates ocean, coast, hills and mountains", () => {
  assert.equal(classifyTerrain(-2, 0), "ocean");
  assert.equal(classifyTerrain(3, 0.02), "coast");
  assert.equal(classifyTerrain(30, 0.4), "hills");
  assert.equal(classifyTerrain(200, 0.6), "mountain");
});

import { summarizeOreSamples } from "../packs/behavior_pack/scripts/core/geology-service.mjs";
test("prospecting summary classifies ore samples by count",()=>{
 const summary=summarizeOreSamples({very_large:80,large:40,medium:20,small:10,traces:5,zero:0});
 assert.deepEqual(summary.map(x=>x.ore),["very_large","large","medium","small","traces"]);
 assert.deepEqual(summary.map(x=>x.abundance),["very_large","large","medium","small","trace"]);
 assert.throws(()=>summarizeOreSamples([]),TypeError);
});

import { createTfcRockColumnProfile } from "../packs/behavior_pack/scripts/core/rock-strata-profiles.mjs";
import { TFC_ROCK_TYPES, TFC_ROCK_LAYER_SETTINGS, getRockCategory, getUnderlyingRockCandidates, createRockStrataProfile, sampleTfcRockStrata } from "../packs/behavior_pack/scripts/core/rock-strata-profiles.mjs";
import { selectRockColumnLayer } from "../packs/behavior_pack/scripts/core/geology-service.mjs";

test("TFC 1.21 rock taxonomy includes all 21 official rock types",()=>{
 assert.equal(Object.keys(TFC_ROCK_TYPES).length,21);
 assert.equal(getRockCategory("granite"),"igneous_intrusive");
 assert.equal(getRockCategory("shale"),"sedimentary");
 assert.equal(getRockCategory("rhyolite"),"igneous_extrusive");
 assert.equal(getRockCategory("marble"),"metamorphic");
 assert.equal(getRockCategory("not_a_rock"),null);
});
test("Field Guide strata relationships connect extrusive, sedimentary and metamorphic rocks",()=>{
 assert.deepEqual(getUnderlyingRockCandidates("basalt"),["gabbro"]);
 assert.deepEqual(getUnderlyingRockCandidates("limestone"),["marble"]);
 assert.deepEqual(getUnderlyingRockCandidates("chert"),["quartzite"]);
 assert.ok(getUnderlyingRockCandidates("slate").includes("phyllite"));
});
test("rock strata profile creates contiguous depth bands and preserves source rock relationships",()=>{
 const profile=createRockStrataProfile("basalt",{layerCount:3,layerThickness:32,thicknessVariance:0,random:()=>0});
 assert.deepEqual(profile.layers.map(layer=>[layer.minDepth,layer.maxDepth,layer.rock]),[[0,31,"basalt"],[32,63,"gabbro"],[64,95,"schist"]]);
 assert.equal(selectRockColumnLayer(profile,0),"basalt");
 assert.equal(selectRockColumnLayer(profile,31),"basalt");
 assert.equal(selectRockColumnLayer(profile,32),"gabbro");
 assert.equal(selectRockColumnLayer(profile,64),"schist");
 assert.equal(selectRockColumnLayer(profile,96),"minecraft:stone");
});
test("rock strata profile validates inputs and supports bounded layer counts",()=>{
 assert.throws(()=>createRockStrataProfile("unknown"),RangeError);
 assert.throws(()=>createRockStrataProfile("granite",{layerCount:3,thicknessVariance:3,random:()=>1}),RangeError);
 assert.equal(createRockStrataProfile("granite",{layerCount:99,thicknessVariance:0}).layers.length,8);
 assert.equal(selectRockColumnLayer({layers:[{minDepth:10,maxDepth:2,rock:"invalid"}]},5),"minecraft:stone");
});

test("TFC 1.21.x ore vein catalogue retains all 52 configured features",()=>{
 const profiles=getOreVeinProfiles();
 assert.equal(profiles.length,52);
 assert.equal(new Set(profiles.map(profile=>profile.id)).size,52);
 assert.equal(profiles.find(profile=>profile.id==="diamond").type,"pipe");
 assert.equal(profiles.find(profile=>profile.id==="kaolin_disc").type,"kaolin_disc");
});
test("ore vein eligibility enforces source vertical range and host rock",()=>{
 assert.equal(evaluateOreVeinPlacement("normal_native_gold",{sourceY:20,hostRock:"granite"}).eligible,true);
 assert.equal(evaluateOreVeinPlacement("normal_native_gold",{sourceY:20,hostRock:"limestone"}).reason,"unsupported_host_rock");
 assert.equal(evaluateOreVeinPlacement("normal_native_gold",{sourceY:100,hostRock:"granite"}).reason,"outside_vertical_range");
 assert.equal(evaluateOreVeinPlacement("missing",{sourceY:20,hostRock:"granite"}).reason,"unknown_vein");
});
test("kaolin vein requires the official biome tag rather than a host rock",()=>{
 assert.deepEqual(getEligibleOreVeinProfiles({sourceY:0}),[]);
 assert.equal(evaluateOreVeinPlacement("kaolin_disc",{sourceY:0,placementGroup:"veins"}).reason,"unsupported_placement_group");
 assert.equal(evaluateOreVeinPlacement("kaolin_disc",{sourceY:0,placementGroup:"kaolin"}).eligible,true);
 assert.equal(evaluateOreVeinPlacement("kaolin_disc",{sourceY:2,placementGroup:"kaolin"}).reason,"outside_vertical_range");
});
test("eligible vein lookup filters source host and height without inventing a spawn chance",()=>{
 const candidates=getEligibleOreVeinProfiles({hostRock:"gabbro",sourceY:0,placementGroup:"veins"});
 assert.ok(candidates.some(profile=>profile.id==="diamond"));
 assert.ok(candidates.every(profile=>profile.hostRocks.includes("gabbro")&&profile.minY<=0&&profile.maxY>=0));
 assert.deepEqual(getEligibleOreVeinProfiles({hostRock:"gabbro",sourceY:999,placementGroup:"veins"}),[]);
});

test("TFC 1.21 overworld rock-layer graph preserves weighted region roots and depth transitions",()=>{
 assert.deepEqual(TFC_ROCK_LAYER_SETTINGS.land,["sedimentary","sedimentary","sedimentary","igneous_extrusive"]);
 assert.deepEqual(TFC_ROCK_LAYER_SETTINGS.ocean_floor,["igneous_extrusive"]);
 const land=sampleTfcRockStrata("land",{layerCount:3,random:()=>0});
 assert.deepEqual(land.layers.map(layer=>layer.rock),["chalk","marble","gneiss"]);
 const ocean=sampleTfcRockStrata("ocean_floor",{layerCount:3,random:()=>0});
 assert.deepEqual(ocean.layers.map(layer=>layer.rock),["andesite","diorite","gneiss"]);
 let volcanicRoll=0;const volcanic=sampleTfcRockStrata("volcanic",{layerCount:2,random:()=>volcanicRoll++===0?0.4:0});
 assert.deepEqual(volcanic.layers.map(layer=>layer.rock),["andesite","andesite"]);
});
test("TFC rock-layer sampler validates region type and random values",()=>{
 assert.throws(()=>sampleTfcRockStrata("unknown"),RangeError);
 assert.throws(()=>sampleTfcRockStrata("land",{random:()=>1}),RangeError);
});

test("ore vein geometry parameters match source configured features",()=>{
 const profiles=getOreVeinProfiles();
 const coal=profiles.find(profile=>profile.id==="bituminous_coal");
 assert.equal(coal.height,3);
 assert.equal(coal.project,true);
 assert.equal(coal.projectOffset,true);
 const diamond=profiles.find(profile=>profile.id==="diamond");
 assert.deepEqual([diamond.height,diamond.radius,diamond.minSkew,diamond.maxSkew,diamond.minSlant,diamond.maxSlant],[60,5,5,13,0,2]);
 const dike=profiles.find(profile=>profile.id==="granite_dike");
 assert.deepEqual([dike.height,dike.radius,dike.minSkew,dike.maxSkew,dike.minSlant,dike.maxSlant],[150,18,7,20,2,5]);
 assert.equal(profiles.find(profile=>profile.id==="sulfur").nearLava,true);
 assert.equal(profiles.find(profile=>profile.id==="kaolin_disc").indicator.depth,35);
 assert.equal(profiles.find(profile=>profile.id==="kaolin_disc").indicator.blocks[0],"tfc:plant/blood_lily");
});

test("disc and kaolin-disc samplers enforce their vertical extent and density",()=>{
 const disc=createOreVeinShape("amethyst",()=>0.5);
 assert.equal(disc.type,"disc");
 assert.equal(sampleOreVeinPlacementChance("amethyst",disc,0,0,0),0.2);
 assert.equal(sampleOreVeinPlacementChance("amethyst",disc,0,5,0),0);
 const kaolin=createOreVeinShape("kaolin_disc",()=>0.5);
 assert.equal(sampleOreVeinPlacementChance("kaolin_disc",kaolin,0,0,0),1);
});
test("cluster sampler uses a three-dimensional metaball field",()=>{
 const shape=createOreVeinShape("normal_native_gold",()=>0.5);
 assert.equal(shape.type,"cluster");
 assert.equal(sampleOreVeinPlacementChance("normal_native_gold",shape,0,0,0),0.25);
 assert.equal(sampleOreVeinPlacementChance("normal_native_gold",shape,100,100,100),0);
});
test("pipe sampler applies skew, slant, height and source density",()=>{
 const shape=createOreVeinShape("diamond",()=>0.5);
 assert.equal(shape.type,"pipe");
 assert.equal(sampleOreVeinPlacementChance("diamond",shape,0,0,0),0.15);
 assert.equal(sampleOreVeinPlacementChance("diamond",shape,0,60,0),0);
 assert.equal(sampleOreVeinPlacementChance("diamond",shape,100,0,100),0);
});
test("vein geometry rejects invalid random sources and mismatched shapes",()=>{
 assert.throws(()=>createOreVeinShape("diamond",()=>1),RangeError);
 assert.equal(sampleOreVeinPlacementChance("diamond",{type:"cluster",balls:[]},0,0,0),0);
});

import { chooseTfcRockRegionType } from "../packs/behavior_pack/scripts/core/rock-strata-profiles.mjs";

test("TFC ChooseRocks region selection prioritizes nearest volcanic and uplift points",()=>{
 assert.equal(chooseTfcRockRegionType({land:true},[]),"land");
 assert.equal(chooseTfcRockRegionType({land:false},[]),"ocean_floor");
 assert.equal(chooseTfcRockRegionType({land:true},[{dx:0,dz:0,volcanic:true}]),"volcanic");
 assert.equal(chooseTfcRockRegionType({land:true},[{dx:1,dz:0,mountain:true}]),"uplift");
 assert.equal(chooseTfcRockRegionType({land:false},[{dx:2,dz:0,volcanic:true},{dx:0,dz:1,mountain:true}]),"uplift");
 assert.equal(chooseTfcRockRegionType({land:true},[{dx:0,dz:0,volcanic:true},{dx:2,dz:0,mountain:true}]),"volcanic");
 assert.equal(chooseTfcRockRegionType({land:true},[{dx:2,dz:0,hotSpotAge:1}]),"volcanic");
});

test("uplift strata follow the official uplift to low-grade to high-grade path",()=>{
 const uplift=sampleTfcRockStrata("uplift",{layerCount:3,random:()=>0});
 assert.deepEqual(uplift.layers.map(layer=>layer.rock),["diorite","phyllite","gneiss"]);
});

test("regional TFC rock graph produces contiguous depth-addressable columns",()=>{
 const column=createTfcRockColumnProfile("land",{layerCount:3,layerThickness:32,thicknessVariance:0,random:()=>0});
 assert.deepEqual(column.layers.map(layer=>[layer.minDepth,layer.maxDepth,layer.rock]),[[0,31,"chalk"],[32,63,"marble"],[64,95,"gneiss"]]);
 assert.equal(column.surfaceRock,"chalk");
 assert.equal(column.depth,95);
 assert.equal(selectRockColumnLayer(column,0),"chalk");
 assert.equal(selectRockColumnLayer(column,32),"marble");
 assert.equal(selectRockColumnLayer(column,95),"gneiss");
 assert.equal(selectRockColumnLayer(column,96),"minecraft:stone");
});
test("regional rock columns validate thickness settings",()=>{
 assert.throws(()=>createTfcRockColumnProfile("land",{layerThickness:0}),RangeError);
 assert.throws(()=>createTfcRockColumnProfile("land",{thicknessVariance:-1}),RangeError);
});

import { getTfcRockBlockId } from "../packs/behavior_pack/scripts/core/rock-strata-profiles.mjs";
test("TFC strata resolve to canonical raw, hardened, gravel and cobble block identifiers",()=>{
 assert.equal(getTfcRockBlockId("granite"),"tfc:rock/raw/granite");
 assert.equal(getTfcRockBlockId("marble","hardened"),"tfc:rock/hardened/marble");
 assert.equal(getTfcRockBlockId("basalt","gravel"),"tfc:rock/gravel/basalt");
 assert.equal(getTfcRockBlockId("gneiss","cobble"),"tfc:rock/cobble/gneiss");
 assert.throws(()=>getTfcRockBlockId("unknown"),RangeError);
 assert.throws(()=>getTfcRockBlockId("granite","smooth"),RangeError);
});

test("ore vein eligibility uses the actual host rock resolved from regional depth layers",()=>{
 const column=createRockStrataProfile("granite",{layerCount:1,layerThickness:32,thicknessVariance:0});
 const matching=evaluateOreVeinInRockColumn("normal_native_gold",column,{depth:5,sourceY:20,placementGroup:"veins"});
 assert.equal(matching.host.rock,"granite");
 assert.equal(matching.host.blockId,"tfc:rock/raw/granite");
 assert.equal(matching.eligible,true);
 const mismatch=evaluateOreVeinInRockColumn("normal_native_gold",{layers:[{minDepth:0,maxDepth:31,rock:"chalk",blockId:"tfc:rock/raw/chalk"}]},{depth:5,sourceY:20,placementGroup:"veins"});
 assert.equal(mismatch.host.rock,"chalk");
 assert.equal(mismatch.reason,"unsupported_host_rock");
});

test("ore vein block candidate requires eligible geology and positive source shape chance",()=>{
 const column=createRockStrataProfile("granite",{layerCount:1,layerThickness:32,thicknessVariance:0});
 const shape=createOreVeinShape("normal_native_gold",()=>0.5);
 const valid=evaluateOreVeinBlockCandidate("normal_native_gold",shape,column,{depth:5,sourceY:20,placementGroup:"veins",x:0,y:0,z:0});
 assert.equal(valid.eligible,true);
 assert.equal(valid.candidate,true);
 assert.equal(valid.chance,0.25);
 assert.deepEqual(valid.replacementOptions,[{weight:35,block:"tfc:ore/poor_native_gold/granite"},{weight:40,block:"tfc:ore/normal_native_gold/granite"},{weight:25,block:"tfc:ore/rich_native_gold/granite"}]);
 const wrongHost=evaluateOreVeinBlockCandidate("normal_native_gold",shape,{layers:[{minDepth:0,maxDepth:31,rock:"chalk",blockId:"tfc:rock/raw/chalk"}]},{depth:5,sourceY:20,placementGroup:"veins"});
 assert.equal(wrongHost.candidate,false);
 assert.equal(wrongHost.reason,"unsupported_host_rock");
 const wrongHeight=evaluateOreVeinBlockCandidate("normal_native_gold",shape,column,{depth:5,sourceY:100,placementGroup:"veins"});
 assert.equal(wrongHeight.candidate,false);
 assert.equal(wrongHeight.reason,"outside_vertical_range");
});

test("weighted ore replacement rules select poor, normal and rich blocks deterministically",()=>{
 const profile=getOreVeinProfiles().find(entry=>entry.id==="normal_native_gold");
 const host="tfc:rock/raw/granite";
 assert.equal(chooseOreReplacementBlock(profile,host,()=>0.34),"tfc:ore/poor_native_gold/granite");
 assert.equal(chooseOreReplacementBlock(profile,host,()=>0.35),"tfc:ore/normal_native_gold/granite");
 assert.equal(chooseOreReplacementBlock(profile,host,()=>0.75),"tfc:ore/rich_native_gold/granite");
 assert.equal(chooseOreReplacementBlock(profile,"tfc:rock/raw/chalk",()=>0.5),null);
 assert.throws(()=>chooseOreReplacementBlock(profile,host,()=>1),RangeError);
});

import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
test("all 21 TFC raw rock block identifiers are registered with texture atlas entries",()=>{
 const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
 const files=readdirSync(join(root,"packs/behavior_pack/blocks")).filter(name=>name.startsWith("rock_raw_")&&name.endsWith(".json"));
 const ids=new Set(files.map(name=>JSON.parse(readFileSync(join(root,"packs/behavior_pack/blocks",name),"utf8"))["minecraft:block"].description.identifier));
 const terrain=JSON.parse(readFileSync(join(root,"packs/resource_pack/textures/terrain_texture.json"),"utf8"));
 assert.equal(files.length,21);
 for(const rock of Object.keys(TFC_ROCK_TYPES)){
  assert.ok(ids.has("tfc:rock/raw/"+rock),rock+" raw rock block missing");
  assert.ok(terrain.texture_data["tfc_rock_raw_"+rock],rock+" texture atlas entry missing");
 }
});

import { getProspectingOreBlockMap } from "../packs/behavior_pack/scripts/core/geology-service.mjs";

test("prospecting map includes official small-ore indicator blocks but excludes plant indicators",()=>{
 const map=getProspectingOreBlockMap();
 const indicators=getOreVeinProfiles().flatMap(vein=>vein.indicator?.blocks??[]);
 const smallOres=[...new Set(indicators.filter(id=>id.startsWith("tfc:ore/small_")))];
 assert.ok(smallOres.length>0);
 for(const id of smallOres){
  assert.equal(map[id],id.slice("tfc:ore/small_".length),id);
 }
 assert.equal(map["tfc:plant/blood_lily"],undefined);
});

test("TFC prospecting map includes registered ore grades and deposits but excludes rock dikes",()=>{
 const map=getProspectingOreBlockMap();
 assert.ok(Object.keys(map).length>200);
 assert.equal(map["tfc:ore/poor_native_copper/rhyolite"],"native_copper");
 assert.equal(map["tfc:ore/normal_native_copper/rhyolite"],"native_copper");
 assert.equal(map["tfc:ore/rich_native_copper/rhyolite"],"native_copper");
 assert.equal(map["tfc:deposit/native_copper/rhyolite"],"native_copper");
 assert.equal(map["tfc:ore/normal_bismuthinite/shale"],"bismuthinite");
 assert.equal(map["tfc:bituminous_coal"],"bituminous_coal");
 assert.equal(map["tfc:rock/raw/diorite"],undefined);
});



test("ore placement resolver applies geometry chance then weighted host replacement",()=>{
 const column={defaultRock:"granite",layers:[{index:0,minDepth:0,maxDepth:32,maxDepth:32,rock:"granite",blockId:"tfc:rock/raw/granite"}]};
 const failed=resolveOreVeinBlockPlacement("normal_native_gold",{type:"cluster",balls:[{x:0,y:0,z:0,weight:4}]},column,{depth:8,sourceY:20,placementGroup:"veins",x:0,y:0,z:0,random:()=>0.999999});
 assert.equal(failed.placed,false);
 const candidate=evaluateOreVeinBlockCandidate("normal_native_gold",{type:"cluster",balls:[{x:0,y:0,z:0,weight:4}]},column,{depth:8,sourceY:20,placementGroup:"veins",x:0,y:0,z:0});
 assert.equal(candidate.eligible,true,JSON.stringify(candidate));
 assert.ok(candidate.replacementOptions.length>0,JSON.stringify(candidate));
 assert.ok(candidate.chance>0,JSON.stringify(candidate));
 const result=resolveOreVeinBlockPlacement("normal_native_gold",{type:"cluster",balls:[{x:0,y:0,z:0,weight:4}]},column,{depth:8,sourceY:20,placementGroup:"veins",x:0,y:0,z:0,random:()=>0});
 assert.equal(result.placed,true,JSON.stringify(result));
 assert.ok(result.blockId.startsWith("tfc:ore/"));
 assert.match(result.blockId,/native_gold/);
 assert.equal(result.host.blockId,"tfc:rock/raw/granite");
});

test("ore placement resolver rejects invalid random values",()=>{
 const column={defaultRock:"granite",layers:[{index:0,minDepth:0,maxDepth:32,rock:"granite",blockId:"tfc:rock/raw/granite"}]};
 assert.throws(()=>resolveOreVeinBlockPlacement("normal_native_gold",{type:"cluster",balls:[{x:0,y:0,z:0,weight:4}]},column,{depth:8,sourceY:20,placementGroup:"veins",random:()=>1}),/\[0, 1\)/);
});
