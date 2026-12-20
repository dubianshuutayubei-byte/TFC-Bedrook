import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CROP_PROFILES } from "../packs/behavior_pack/scripts/core/crop-profiles.mjs";
const block=JSON.parse(readFileSync(new URL("../packs/behavior_pack/blocks/crop.json",import.meta.url),"utf8"))["minecraft:block"];
const models=JSON.parse(readFileSync(new URL("../packs/resource_pack/models/blocks/crop.geo.json",import.meta.url),"utf8"))["minecraft:geometry"];
const atlas=JSON.parse(readFileSync(new URL("../packs/resource_pack/textures/terrain_texture.json",import.meta.url),"utf8")).texture_data;
test("each crop species has four unique growth-stage models and a texture atlas region",()=>{
 const ids=[...block.description.states["tfc:crop_type"]];
 assert.equal(ids.length,29);
 assert.deepEqual([...ids].sort(),Object.keys(CROP_PROFILES).sort());
 assert.equal(models.length,ids.length*4);
 assert.equal(block.permutations.length,ids.length*4);
 assert.equal(atlas.tfc_crop.textures,"textures/blocks/crop_species_atlas");
 for(let i=0;i<ids.length;i++){
  const species=ids[i],x=(i%8)*16,y=Math.floor(i/8)*16;
  for(let age=0;age<4;age++){
   const id=`geometry.tfc.crop_${species}_age_${age}`;
   const model=models.find(m=>m.description.identifier===id);
   assert.ok(model,"missing model "+id);
   assert.equal(model.description.texture_width,128);
   assert.equal(model.description.texture_height,64);
   assert.deepEqual(model.bones[0].cubes[0].uv,[x,y]);
   assert.ok(block.permutations.some(p=>p.condition===`query.block_state('tfc:crop_type') == '${species}' && query.block_state('tfc:age') == ${age}`&&p.components["minecraft:geometry"]===id));
  }
 }
});
test("crop models preserve non-colliding plant behavior and runtime growth component",()=>{
 assert.equal(block.components["minecraft:collision_box"],false);
 assert.equal(block.components["minecraft:selection_box"],false);
 assert.ok(block.components["tfc:crop_growth"]);
});
