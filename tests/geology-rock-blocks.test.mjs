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
