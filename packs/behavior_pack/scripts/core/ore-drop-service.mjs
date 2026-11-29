import { getOreVeinProfiles } from "./ore-vein-profiles.mjs";
import { getOreDropItemId } from "./ore-processing-service.mjs";

function resolveDrop(blockId){
 const id=String(blockId??"");
 if(id.startsWith("tfc:ore/")){
  const parts=id.split("/");
  if(parts.length!==3||!parts[1]||!parts[2])return null;
  const match=parts[1].match(/^(poor|normal|rich)_(.+)$/);
  const itemId=match?getOreDropItemId(match[2],match[1]):getOreDropItemId(parts[1]);
  return itemId?Object.freeze({blockId:id,itemId,minCount:1,maxCount:1,source:"tfc_ore_loot"}):null;
 }
 if(id.startsWith("tfc:deposit/")){
  const parts=id.split("/");
  if(parts.length===3&&parts[1]&&parts[2])return Object.freeze({blockId:id,itemId:id,minCount:1,maxCount:1,source:"tfc_deposit_loot"});
 }
 if(id==="tfc:bituminous_coal"||id==="tfc:lignite")return Object.freeze({blockId:id,itemId:"tfc:ore/"+id.slice(4),minCount:1,maxCount:1,source:"tfc_special_ore_loot"});
 if(id==="tfc:halite")return Object.freeze({blockId:id,itemId:"tfc:powder/salt",minCount:1,maxCount:3,source:"tfc_halite_loot"});
 return null;
}

/** Source-derived block-to-item drops for all configured TFC 1.21.x vein outputs. */
export function getOreBlockDropMap(){
 const result={};
 for(const vein of getOreVeinProfiles()){
  for(const group of vein.replacementGroups??[]){
   for(const output of group.with??[]){
    const profile=resolveDrop(output.block);
    if(profile)result[profile.blockId]=profile;
   }
  }
 }
 for(const id of ["tfc:bituminous_coal","tfc:lignite","tfc:halite"]){
  const profile=resolveDrop(id);
  if(profile)result[id]=profile;
 }
 return Object.freeze(result);
}
export function getOreBlockDropProfile(blockId){
 return getOreBlockDropMap()[String(blockId??"")]??null;
}
