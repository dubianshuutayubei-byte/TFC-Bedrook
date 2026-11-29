#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const bp=path.join(root,"packs/behavior_pack");
const nodes=[],edges=[],errors=[],warnings=[];
const addNode=(id,type,file)=>nodes.push({id,type,file:path.relative(root,file).replaceAll("\\","/")});
const addEdge=(from,to,relation,file)=>edges.push({from,to,relation,file:path.relative(root,file).replaceAll("\\","/")});
async function files(dir,ext=".json"){
  let entries;try{entries=await fs.readdir(dir,{withFileTypes:true});}catch{return [];}
  const out=[];for(const e of entries){const p=path.join(dir,e.name);if(e.isDirectory())out.push(...await files(p,ext));else if(e.isFile()&&e.name.endsWith(ext))out.push(p);}return out;
}
async function readJson(file){try{return JSON.parse(await fs.readFile(file,"utf8"));}catch(error){errors.push("Invalid JSON "+path.relative(root,file)+": "+error.message);return null;}}
const itemIds=new Set(),blockIds=new Set(),entityIds=new Set(),recipeIds=new Set(),spawnIds=new Set();
const itemFiles=await files(path.join(bp,"items")),blockFiles=await files(path.join(bp,"blocks"));
const entityFiles=await files(path.join(bp,"entities")),spawnFiles=await files(path.join(bp,"spawn_rules"));
const recipeFiles=await files(path.join(bp,"recipes"));
for(const [list,rootKey,set,type] of [[itemFiles,"minecraft:item",itemIds,"item"],[blockFiles,"minecraft:block",blockIds,"block"],[entityFiles,"minecraft:entity",entityIds,"entity"]]){
 for(const file of list){const data=await readJson(file);const id=data?.[rootKey]?.description?.identifier;if(!id){errors.push("Missing "+rootKey+" identifier: "+path.relative(root,file));continue;}if(set.has(id))errors.push("Duplicate "+type+" id: "+id);set.add(id);addNode(id,type,file);}
}
for(const file of spawnFiles){const data=await readJson(file);const id=data?.["minecraft:spawn_rules"]?.description?.identifier;if(!id){errors.push("Missing spawn-rule identifier: "+path.relative(root,file));continue;}spawnIds.add(id);addNode("spawn:"+id,"spawn_rule",file);addEdge("spawn:"+id,id,"spawns_entity",file);if(!entityIds.has(id))errors.push("Spawn rule has no matching entity: "+id);}
for(const file of recipeFiles){
 const data=await readJson(file);if(!data)continue;const type=Object.keys(data).find(k=>k.startsWith("minecraft:recipe_"));const recipe=data[type];if(!recipe)continue;
 const id="recipe:"+path.basename(file,path.extname(file));recipeIds.add(id);addNode(id,"recipe",file);
 const outputs=[recipe.result,recipe.results].flat().filter(Boolean);
 for(const output of outputs){const item=output.item??output.id;if(typeof item==="string"){addEdge(id,item,"produces",file);if(item.startsWith("tfc:")&&!itemIds.has(item)&&!blockIds.has(item))errors.push("Recipe output not registered: "+item+" ("+path.basename(file)+")");}}
 const inputs=[];for(const value of Object.values(recipe.key??{})){if(Array.isArray(value))inputs.push(...value);else inputs.push(value);}for(const value of recipe.ingredients??[])inputs.push(value);
 for(const input of inputs){const item=input?.item??input?.tag;if(typeof item==="string"){addEdge(item,id,"consumed_by",file);if(item.startsWith("tfc:")&&!itemIds.has(item)&&!blockIds.has(item))warnings.push("Custom recipe input not registered: "+item+" ("+path.basename(file)+")");}}
}
for(const file of itemFiles){const data=await readJson(file);const id=data?.["minecraft:item"]?.description?.identifier;const target=data?.["minecraft:item"]?.components?.["minecraft:block_placer"]?.block;if(id&&target)addEdge(id,target,"places_block",file);}
const rosterFile=path.join(bp,"data/fauna-roster.json");
const roster=await readJson(rosterFile);
for(const species of roster?.species??[]){const id="tfc:"+species.id;if(entityIds.has(id))addEdge("fauna_roster",id,"lists_species",rosterFile);else if(species.status==="native_entity_state_adapter")addEdge("fauna_roster","minecraft:"+species.id,"uses_native_entity_adapter",rosterFile);else errors.push("Official fauna roster entry has no custom entity: "+id);}
const report={generatedAt:new Date().toISOString(),target:"Bedrock 26.60 / Script API 2.11.0",summary:{items:itemIds.size,blocks:blockIds.size,entities:entityIds.size,spawnRules:spawnIds.size,recipes:recipeIds.size,nodes:nodes.length,edges:edges.length,errors:errors.length,warnings:warnings.length},nodes,edges,errors,warnings};
console.log("Reference graph:",JSON.stringify(report.summary));
for(const error of errors)console.error("ERROR:",error);
for(const warning of warnings)console.warn("WARNING:",warning);
if(process.argv.includes("--write")){const dist=path.join(root,"dist");await fs.mkdir(dist,{recursive:true});await fs.writeFile(path.join(dist,"reference-graph.json"),JSON.stringify(report,null,2)+"\n");console.log("Wrote dist/reference-graph.json");}
if(errors.length)process.exit(1);
