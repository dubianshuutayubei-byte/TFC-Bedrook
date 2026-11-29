#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const bp=path.join(root,"packs/behavior_pack"),rp=path.join(root,"packs/resource_pack");
const errors=[],warnings=[];
async function json(p){return JSON.parse(await fs.readFile(p,"utf8"));}
async function list(dir){return (await fs.readdir(dir,{withFileTypes:true})).filter(x=>x.isFile()&&x.name.endsWith(".json")).map(x=>x.name);}
const itemFiles=await list(path.join(bp,"items")),blockFiles=await list(path.join(bp,"blocks"));
const itemIds=new Map(),blockIds=new Map();
for(const [kind,files,map,folder,rootKey] of [["item",itemFiles,itemIds,"items","minecraft:item"],["block",blockFiles,blockIds,"blocks","minecraft:block"]]){
 for(const file of files){const p=path.join(bp,folder,file);const d=await json(p);const def=d[rootKey];const id=def?.description?.identifier;if(!id){errors.push(folder+"/"+file+": missing identifier");continue;}if(map.has(id))errors.push("duplicate "+kind+" identifier "+id+" in "+file+" and "+map.get(id));else map.set(id,file);}
}
const atlasItems=await json(path.join(rp,"textures/item_texture.json"));
const atlasBlocks=await json(path.join(rp,"textures/terrain_texture.json"));
const itemAtlas=atlasItems.texture_data??{},blockAtlas=atlasBlocks.texture_data??{};
const lang=(await fs.readFile(path.join(rp,"texts/ja_JP.lang"),"utf8")).split(/\r?\n/);
const langKeys=new Set(lang.filter(x=>x&&!x.trim().startsWith("#")&&x.includes("=")).map(x=>x.slice(0,x.indexOf("=")).trim()));
for(const file of itemFiles){
 const d=(await json(path.join(bp,"items",file)))["minecraft:item"];const id=d.description.identifier;
 const icon=d.components?.["minecraft:icon"];const key=typeof icon==="string"?icon:icon?.texture;
 if(key&&!itemAtlas[key])errors.push("item "+id+": missing item texture atlas key "+key);
 if(!langKeys.has("item."+id+".name"))warnings.push("item "+id+": missing Japanese display-name translation");
 const placed=d.components?.["minecraft:block_placer"]?.block;
 if(placed&&!blockIds.has(placed))errors.push("item "+id+": block placer points to missing block "+placed);
}
for(const file of blockFiles){
 const d=(await json(path.join(bp,"blocks",file)))["minecraft:block"];const id=d.description.identifier;
 for(const [slot,material] of Object.entries(d.components?.["minecraft:material_instances"]??{})){
  if(material.texture&&!blockAtlas[material.texture])errors.push("block "+id+" material "+slot+": missing terrain atlas key "+material.texture);
 }
 if(!langKeys.has("tile."+id+".name"))warnings.push("block "+id+": missing Japanese display-name translation");
}
const recipesDir=path.join(bp,"recipes");
for(const file of await list(recipesDir)){
 const d=await json(path.join(recipesDir,file));const type=Object.keys(d).find(k=>k.startsWith("minecraft:recipe_"));const recipe=d[type];if(!recipe)continue;
 const outputs=[recipe.result,recipe.results].flat().filter(Boolean);
 for(const out of outputs){const id=out.item??out.id;if(id?.startsWith("tfc:")&&!itemIds.has(id))errors.push("recipe "+file+": output item not registered: "+id);}
 const inputs=[];for(const v of Object.values(recipe.key??{})){if(Array.isArray(v))inputs.push(...v);else inputs.push(v);}for(const v of recipe.ingredients??[])inputs.push(v);
 for(const input of inputs){const id=input?.item??input?.tag;if(typeof id==="string"&&id.startsWith("tfc:")&&!itemIds.has(id)&&!blockIds.has(id))warnings.push("recipe "+file+": custom input not found in item/block definitions: "+id);}
}
console.log("Registered items:",itemIds.size,"| blocks:",blockIds.size,"| recipes:",(await list(recipesDir)).length);
console.log("Japanese language keys:",langKeys.size);
for(const w of warnings)console.warn("WARNING:",w);
for(const e of errors)console.error("ERROR:",e);
if(errors.length)process.exit(1);
console.log("Cross-reference audit passed (warnings are non-blocking).");
