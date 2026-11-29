#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const roots=["packs/behavior_pack","packs/resource_pack"];
const write=process.argv.includes("--write");
const files=[];
async function walk(dir){for(const e of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())await walk(p);else if(e.isFile()&&p.endsWith(".json"))files.push(p);}}
for(const r of roots)await walk(path.join(root,r));
let changed=0;
for(const file of files.sort()){
 const original=await fs.readFile(file,"utf8");
 let parsed;try{parsed=JSON.parse(original);}catch{continue;}
 const normalized=JSON.stringify(parsed,null,2)+"\n";
 if(normalized!==original){changed++;if(write)await fs.writeFile(file,normalized,"utf8");else console.log("Would format:",path.relative(root,file));}
}
console.log((write?"Formatted ":"Would format ")+changed+" JSON file(s).");
if(!write&&changed){console.log("Run npm run fix to apply whitespace-only JSON formatting.");process.exitCode=1;}
