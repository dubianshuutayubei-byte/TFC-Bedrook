import test from "node:test";
import assert from "node:assert/strict";
import {
 getFoxForagePlantId,
 getFoxForagePlantIds,
 isFoxForageTarget
} from "../packs/behavior_pack/scripts/core/fauna-berry-forage-service.mjs";

test("fox forage targets match the complete seasonal berry-bush roster",()=>{
 const plants=getFoxForagePlantIds();
 assert.equal(plants.length,11);
 for(const id of plants){
  assert.equal(getFoxForagePlantId("tfc:plant/"+id+"_bush"),id);
  assert.equal(isFoxForageTarget("tfc:plant/"+id+"_bush","fruiting"),true);
 }
});

test("foxes only forage berry bushes while their seasonal lifecycle is fruiting",()=>{
 for(const stage of ["dormant","healthy","flowering","invalid",null]){
  assert.equal(isFoxForageTarget("tfc:plant/blueberry_bush",stage),false);
 }
 for(const block of ["tfc:plant/banana_plant","tfc:plant/cherry_leaves","minecraft:sweet_berry_bush","minecraft:grass_block","tfc:plant/unknown_bush"]){
  assert.equal(getFoxForagePlantId(block),null);
  assert.equal(isFoxForageTarget(block,"fruiting"),false);
 }
});

test("fox forage roster is returned as a copy",()=>{
 const copy=getFoxForagePlantIds();
 copy.push("not_a_berry");
 assert.equal(getFoxForagePlantIds().length,11);
});
