import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
test("all 327 TFC ore-vein replacement outputs resolve to registered blocks",async()=>{
 const data=JSON.parse(await fs.readFile(path.join(root,"packs/behavior_pack/data/ore-vein-profiles-1.21x.json"),"utf8"));
 const atlas=JSON.parse(await fs.readFile(path.join(root,"packs/resource_pack/textures/terrain_texture.json"),"utf8")).texture_data;
 const lang=await fs.readFile(path.join(root,"packs/resource_pack/texts/ja_JP.lang"),"utf8");
 const files=await fs.readdir(path.join(root,"packs/behavior_pack/blocks")); const registered=new Map();
 for(const file of files.filter(name=>name.endsWith(".json"))){const block=JSON.parse(await fs.readFile(path.join(root,"packs/behavior_pack/blocks",file),"utf8"))["minecraft:block"];registered.set(block.description.identifier,block);}
 const ids=new Set(); for(const vein of data.veins)for(const group of vein.replacementGroups??[])for(const output of group.with??[])ids.add(output.block);
 assert.equal(data.veins.length,52); assert.equal(ids.size,327);
 for(const id of ids){const block=registered.get(id);assert.ok(block,"missing block "+id);const material=block.components["minecraft:material_instances"]["*"];assert.ok(atlas[material.texture],"missing atlas "+material.texture);assert.ok(lang.includes("tile."+id+".name="),"missing Japanese translation "+id);}
});
