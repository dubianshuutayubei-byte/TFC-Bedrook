#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const bp=path.join(root,"packs/behavior_pack");
const manifest=JSON.parse(await fs.readFile(path.join(bp,"manifest.json"),"utf8"));
const deps=new Map((manifest.dependencies??[]).filter(x=>x.module_name).map(x=>[x.module_name,x.version]));
const errors=[],warnings=[],scripts=[];
async function walk(d){for(const e of await fs.readdir(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())await walk(p);else if(e.isFile()&&/\.(mjs|js|cjs)$/.test(e.name))scripts.push(p);}}
await walk(path.join(bp,"scripts"));
const importPattern=/\b(?:from\s*|import\s*)["'](@minecraft\/[^"']+)["']/g;
const relativePattern=/\bfrom\s*["'](\.{1,2}\/[^"']+)["']/g;
for(const file of scripts){
 const source=await fs.readFile(file,"utf8");let m;
 while((m=importPattern.exec(source))){
  if(!deps.has(m[1]))errors.push(path.relative(root,file)+": import "+m[1]+" is missing from behavior manifest dependencies");
 }
 while((m=relativePattern.exec(source))){
  const target=path.resolve(path.dirname(file),m[1]);
  let found=false;for(const candidate of [target,target+".js",target+".mjs",path.join(target,"index.js")]){try{if((await fs.stat(candidate)).isFile()){found=true;break;}}catch{}}
  if(!found)errors.push(path.relative(root,file)+": unresolved relative import "+m[1]);
 }
 if(/\b(?:require\s*\(|process\.versions|node:fs|node:child_process)\b/.test(source))warnings.push(path.relative(root,file)+": Node-only API pattern found in Bedrock runtime script");
}
for(const moduleName of ["@minecraft/server","@minecraft/server-ui"]){
 if(!deps.has(moduleName))errors.push("manifest dependency missing: "+moduleName);
}
for(const [name,version] of deps){
 if(!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(String(version)))errors.push("Invalid version for "+name+": "+version);
}
// Compatibility baseline for the project's stated Bedrock 26.60 target.
const targetEngine=[1,26,60];
const targetApiVersions=new Map([
 ["@minecraft/server","2.11.0"],
 ["@minecraft/server-ui","2.3.0"]
]);
const engine=manifest.header?.min_engine_version;
if(Array.isArray(engine)&&engine.join(".")!==targetEngine.join(".")){
 warnings.push("Target engine changed from 1.26.60; update the documented API compatibility baseline after verifying official release notes.");
}
for(const [name,expected] of targetApiVersions){
 if(deps.has(name)&&deps.get(name)!==expected){
  errors.push(name+" version "+deps.get(name)+" does not match verified Bedrock 26.60 baseline "+expected);
 }
}
if(!Array.isArray(engine)||engine.length!==3||engine.some(x=>!Number.isInteger(x)||x<0))errors.push("min_engine_version must be [major, minor, patch]");
console.log("Bedrock runtime scripts inspected:",scripts.length);
console.log("Manifest API dependencies:",[...deps].map(([k,v])=>k+"@"+v).join(", "));
for(const w of warnings)console.warn("WARNING:",w);
for(const e of errors)console.error("ERROR:",e);
if(errors.length)process.exit(1);
console.log("Bedrock API manifest/import compatibility checks passed for the pinned 26.60 baseline.");
console.log("Note: this checks declared API contract and imports; it does not query Mojang's live API schema or replace in-game validation.");
