import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const database=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/ore-vein-profiles-1.21x.json"),"utf8"));

test("official TFC 1.21.x ore vein database contains the complete 52-file vein directory",()=>{
 assert.equal(database.source.repository,"TerraFirmaCraft/TerraFirmaCraft");
 assert.equal(database.source.branch,"1.21.x");
 assert.equal(database.veins.length,52);
 assert.equal(new Set(database.veins.map(vein=>vein.id)).size,52);
});
test("every TFC ore vein preserves source generation parameters and valid host rocks",()=>{
 const rockIds=new Set(["granite","diorite","gabbro","shale","claystone","limestone","conglomerate","dolomite","chert","chalk","tuff","rhyolite","basalt","andesite","dacite","quartzite","slate","phyllite","schist","gneiss","marble"]);
 for(const vein of database.veins){
  assert.ok(["disc","cluster","pipe","kaolin_disc"].includes(vein.type),vein.id);
  assert.ok(Number.isFinite(vein.rarity)&&vein.rarity>0,vein.id);
  assert.ok(Number.isFinite(vein.density)&&vein.density>=0&&vein.density<=1,vein.id);
  assert.ok(Number.isFinite(vein.minY)&&Number.isFinite(vein.maxY)&&vein.minY<=vein.maxY,vein.id);
  assert.ok(vein.size===null||(Number.isFinite(vein.size)&&vein.size>0),vein.id);
  for(const host of vein.hosts)assert.ok(rockIds.has(host),vein.id+" invalid host "+host);
  if(vein.indicator){assert.ok(Number.isFinite(vein.indicator.depth),vein.id);assert.ok(vein.indicator.blocks.length>0,vein.id);}
 }
});
test("special veins retain their distinct geometry and indicators",()=>{
 const byId=Object.fromEntries(database.veins.map(vein=>[vein.id,vein]));
 assert.equal(byId.diamond.type,"pipe");
 assert.equal(byId.kaolin_disc.type,"kaolin_disc");
 assert.equal(byId.kaolin_disc.indicator.blocks[0],"tfc:plant/blood_lily");
 assert.equal(byId.montane_cassiterite.minY,80);
 assert.equal(byId.montane_cassiterite.maxY,300);
 assert.equal(byId.normal_native_gold.hosts.length,7);
});

import { TFC_ORE_VEIN_PROFILES, getOreVeinProfile, getOreVeinProfilesForPlacementGroup, getEligibleOreVeinProfiles, getOreVeinSourceVersion, chooseOreVeinReplacement } from "../packs/behavior_pack/scripts/core/ore-vein-profiles.mjs";

test("Bedrock runtime catalogue matches the 52 TFC 1.21.x configured veins",()=>{
 assert.equal(getOreVeinSourceVersion(),"1.21.x");
 assert.equal(TFC_ORE_VEIN_PROFILES.length,52);
 assert.equal(getOreVeinProfile("montane_cassiterite").minY,80);
 assert.equal(getOreVeinProfile("montane_cassiterite").maxY,300);
 assert.equal(getOreVeinProfile("montane_cassiterite").rarity,2);
 assert.equal(getOreVeinProfile("kaolin_disc").height,6);
 assert.equal(getOreVeinProfile("kaolin_disc").indicator.spread,5);
});
test("vein catalogue preserves biome placement tag groups and host/depth eligibility",()=>{
 assert.ok(getOreVeinProfilesForPlacementGroup("montane").some(profile=>profile.id==="montane_cassiterite"));
 assert.ok(getOreVeinProfilesForPlacementGroup("river").some(profile=>profile.id==="amethyst"));
 assert.ok(getOreVeinProfilesForPlacementGroup("collisional_mountains").some(profile=>profile.id==="ruby_marble_belt"));
 assert.ok(getEligibleOreVeinProfiles({hostRock:"granite",sourceY:50,placementGroup:"veins"}).some(profile=>profile.id==="normal_native_gold"));
 assert.ok(getEligibleOreVeinProfiles({sourceY:0,placementGroup:"kaolin"}).some(profile=>profile.id==="kaolin_disc"));
 assert.equal(getEligibleOreVeinProfiles({hostRock:"granite",sourceY:500}).length,0);
});

test("Bedrock runtime vein profiles stay byte-for-byte aligned on source parameters",()=>{
 const runtimeById=new Map(TFC_ORE_VEIN_PROFILES.map(profile=>[profile.id,profile]));
 for(const source of database.veins){
  const runtime=runtimeById.get(source.id);
  assert.ok(runtime,source.id+" missing from runtime");
  for(const key of ["type","rarity","density","minY","maxY","size","height","radius","minSkew","maxSkew","minSlant","maxSlant","sign","project","projectOffset","nearLava","randomName"])assert.equal(runtime[key],source[key],source.id+" "+key);
  assert.deepEqual(runtime.hostRocks,source.hosts,source.id+" hosts");
  assert.deepEqual(runtime.placementGroups,source.placementGroups,source.id+" placement groups");
 }
});

test("runtime ore profiles preserve every source replacement group and output block",()=>{
 for(const source of database.veins){
  const runtime=getOreVeinProfile(source.id);
  const expected=(source.replacementGroups??[]).map(group=>({...group,with:group.with.map(entry=>({...entry,weight:entry.weight??1}))}));
  assert.deepEqual(runtime.replacementGroups,expected,source.id+" replacement groups");
  assert.equal(runtime.replacementGroups.length,source.replacementGroupCount,source.id+" replacement group count");
 }
});

test("weighted ore replacement mirrors TFC IWeighted selection and supports singleton outputs",()=>{
 assert.equal(chooseOreVeinReplacement("normal_native_gold","tfc:rock/raw/granite",()=>0),"tfc:ore/poor_native_gold/granite");
 assert.equal(chooseOreVeinReplacement("normal_native_gold","tfc:rock/raw/granite",()=>0.35),"tfc:ore/normal_native_gold/granite");
 assert.equal(chooseOreVeinReplacement("normal_native_gold","tfc:rock/raw/granite",()=>0.9),"tfc:ore/rich_native_gold/granite");
 assert.equal(chooseOreVeinReplacement("sulfur","tfc:rock/raw/granite",()=>0),"tfc:ore/sulfur/granite");
 assert.equal(chooseOreVeinReplacement("normal_native_gold","tfc:rock/raw/marble",()=>0),null);
 assert.throws(()=>chooseOreVeinReplacement("normal_native_gold","tfc:rock/raw/granite",()=>1),RangeError);
});
test("every configured ore vein replacement target has a registered Bedrock block definition",()=>{
 const blockRoot=join(root,"packs/behavior_pack/blocks");
 const identifiers=new Set();
 const visit=directory=>{
  for(const entry of readdirSync(directory,{withFileTypes:true})){
   const path=join(directory,entry.name);
   if(entry.isDirectory()){visit(path);continue;}
   if(!entry.isFile()||!entry.name.endsWith(".json"))continue;
   const definition=JSON.parse(readFileSync(path,"utf8"));
   const id=definition?.["minecraft:block"]?.description?.identifier;
   if(typeof id==="string")identifiers.add(id);
  }
 };
 visit(blockRoot);
 const missing=[];
 for(const vein of database.veins)for(const group of vein.replacementGroups??[])for(const output of group.with??[]){
  if(!identifiers.has(output.block))missing.push(vein.id+": "+output.block);
 }
 assert.deepEqual(missing,[]);
});

test("all 52 source veins preserve their exact replacement groups and weighted outputs",()=>{
 for(const source of database.veins){
  const runtime=getOreVeinProfile(source.id);
  const expected=(source.replacementGroups??[]).map(group=>({...group,with:group.with.map(entry=>({...entry,weight:entry.weight??1}))}));
  assert.deepEqual(runtime.replacementGroups,expected,source.id+" replacement groups");
  for(const group of runtime.replacementGroups){
   assert.ok(group.replace.length>0,source.id+" empty replace list");
   assert.ok(group.with.length>0,source.id+" empty weighted outputs");
   for(const entry of group.with){assert.ok(typeof entry.block==="string"&&entry.block.length>0,source.id+" invalid replacement block");assert.ok((entry.weight??1)>0,source.id+" non-positive replacement weight");}
  }
 }
});
