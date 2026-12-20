import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const block=JSON.parse(readFileSync(new URL("../packs/behavior_pack/blocks/crop.json",import.meta.url),"utf8"))["minecraft:block"];
const geometry=JSON.parse(readFileSync(new URL("../packs/resource_pack/models/blocks/crop.geo.json",import.meta.url),"utf8"))["minecraft:geometry"];

test("crop age states select four registered growth-stage geometries",()=>{
 const states=block.description.states["tfc:age"];
 assert.deepEqual(states,[0,1,2,3]);
 const ids=geometry.map(model=>model.description.identifier);
 assert.deepEqual(ids,["geometry.tfc.crop_age_0","geometry.tfc.crop_age_1","geometry.tfc.crop_age_2","geometry.tfc.crop_age_3"]);
 for(let age=0;age<=3;age++){
  const permutation=block.permutations.find(entry=>entry.condition===`query.block_state('tfc:age') == ${age}`);
  assert.ok(permutation,"missing crop age "+age+" geometry permutation");
  assert.equal(permutation.components["minecraft:geometry"],ids[age]);
 }
});

test("crop growth-stage geometry becomes progressively taller without leaving the block footprint",()=>{
 const heights=geometry.map(model=>Math.max(...model.bones.flatMap(bone=>bone.cubes.map(cube=>cube.size[1]))));
 assert.deepEqual(heights,[4,7,11,15]);
 for(const model of geometry){
  for(const bone of model.bones)for(const cube of bone.cubes){
   assert.equal(cube.size.length,3);
   assert.ok(cube.size.every(value=>Number.isFinite(value)&&value>0));
  }
 }
});

test("crop geometry retains the existing shared atlas material and non-colliding plant behavior",()=>{
 assert.equal(block.components["minecraft:material_instances"]["*"].texture,"tfc_crop");
 assert.equal(block.components["minecraft:collision_box"],false);
 assert.equal(block.components["minecraft:selection_box"],false);
 assert.equal(block.components["tfc:crop_growth"]!==undefined,true);
});
