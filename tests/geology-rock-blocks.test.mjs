import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TFC_ROCK_TYPES } from "../packs/behavior_pack/scripts/core/rock-strata-profiles.mjs";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
test("all 21 TFC raw rock blocks are registered with atlas and Japanese names",async()=>{
 const atlas=JSON.parse(await fs.readFile(path.join(root,"packs/resource_pack/textures/terrain_texture.json"),"utf8")).texture_data;
 const lang=await fs.readFile(path.join(root,"packs/resource_pack/texts/ja_JP.lang"),"utf8");
 for(const rock of Object.keys(TFC_ROCK_TYPES)){
  const id="tfc:rock/raw/"+rock,key="tfc_rock_raw_"+rock;
  const file=path.join(root,"packs/behavior_pack/blocks","rock_raw_"+rock+".json");
  const block=JSON.parse(await fs.readFile(file,"utf8"))["minecraft:block"];
  assert.equal(block.description.identifier,id); assert.ok(atlas[key]); assert.ok(lang.includes("tile."+id+".name="));
 }
});

import veinDatabase from "../packs/behavior_pack/data/ore-vein-profiles-1.21x.json" with { type: "json" };

test("all configured TFC vein output identifiers have matching Bedrock block definitions",async()=>{
 const atlas=JSON.parse(await fs.readFile(path.join(root,"packs/resource_pack/textures/terrain_texture.json"),"utf8")).texture_data;
 const lang=await fs.readFile(path.join(root,"packs/resource_pack/texts/ja_JP.lang"),"utf8");
 const outputs=[...new Set(veinDatabase.veins.flatMap(vein=>(vein.replacementGroups??[]).flatMap(group=>group.with.map(entry=>entry.block))))].sort();
 assert.equal(outputs.length,327);
 assert.ok(atlas.tfc_pottery,"temporary shared ore texture atlas entry");
 for(const id of outputs){
  const slug=id.replace(/^tfc:/,"").replaceAll("/","_");
  const file=id.startsWith("tfc:rock/raw/") ? path.join(root,"packs/behavior_pack/blocks","rock_raw_"+id.slice("tfc:rock/raw/".length)+".json") : path.join(root,"packs/behavior_pack/blocks","ore_"+slug+".json");
  const block=JSON.parse(await fs.readFile(file,"utf8"))["minecraft:block"];
  assert.equal(block.description.identifier,id,id+" identifier");
  const expectedTexture=id.startsWith("tfc:rock/raw/") ? "tfc_rock_raw_"+id.slice("tfc:rock/raw/".length) : "tfc_pottery";
  assert.equal(block.components["minecraft:material_instances"]["*"].texture,expectedTexture,id+" texture key");
  assert.ok(atlas[expectedTexture],id+" atlas registration");
  assert.ok(lang.includes("tile."+id+".name="),id+" Japanese display name");
 }
});
