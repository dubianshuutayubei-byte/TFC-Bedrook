import ORE_DATA from "../../data/ore-processing-profiles-1.21x.json" with { type: "json" };

const BY_ID=new Map(ORE_DATA.ores.map(ore=>[ore.id,ore]));
const GRADE_SET=new Set(ORE_DATA.gradeOrder);

/** Returns the official TFC 1.21.x ore classification, or null for unknown keys. */
export function getOreProcessingProfile(oreId){
 return BY_ID.get(String(oreId??"").toLowerCase())??null;
}

/** Resolve the item obtained from a mined ore block, using TFC's item registry naming. */
export function getOreDropItemId(oreId,grade=null){
 const ore=getOreProcessingProfile(oreId);
 if(!ore||!ore.hasBlock)return null;
 if(ore.type==="gem")return "tfc:ore/"+ore.id;
 if(ore.type==="graded"){
  const normalized=String(grade??"normal").toLowerCase();
  if(!GRADE_SET.has(normalized))return null;
  return "tfc:ore/"+normalized+"_"+ore.id;
 }
 return "tfc:ore/"+ore.id;
}

/** Resolve the metal family produced by smelting a metal-bearing ore. */
export function getOreMetalProduct(oreId){
 const ore=getOreProcessingProfile(oreId);
 return ore?.metal??null;
}

/** Enumerate the item ids registered by TFCItems for this ore family. */
export function getOreRegisteredItemIds(oreId){
 const ore=getOreProcessingProfile(oreId);
 if(!ore)return [];
 const ids=[];
 if(ore.type==="graded"){
  for(const grade of ORE_DATA.gradeOrder)ids.push("tfc:ore/"+grade+"_"+ore.id);
 }else{
  ids.push("tfc:ore/"+ore.id);
 }
 if(ore.gemItemId)ids.push(ore.gemItemId);
 if(ore.hasPowder)ids.push("tfc:powder/"+ore.id);
 return ids;
}

export function getOreProcessingCatalog(){
 return ORE_DATA.ores;
}

/** The twelve official TFC small-ore-piece item IDs used by prospecting and panning. */
export function getOreSmallPieceItemId(oreId){
 const id=String(oreId??"").toLowerCase();
 return ORE_DATA.smallOrePieceOres.includes(id)?"tfc:ore/small_"+id:null;
}

/** Resolve a TFC ore block ID (including host rock suffix) to its source ore item drop. */
export function getOreBlockDropItemId(blockId){
 const parts=String(blockId??"").split("/");
 if(parts.length!==3||parts[0]!=="tfc:ore"||!parts[1]||!parts[2])return null;
 const key=parts[1];
 const gradeMatch=key.match(/^(poor|normal|rich)_(.+)$/);
 return gradeMatch?getOreDropItemId(gradeMatch[2],gradeMatch[1]):getOreDropItemId(key);
}


const ORE_HEATING_OUTPUT_MB=Object.freeze({
 small_ore_block:10,
 poor:15,
 normal:25,
 rich:35
});

/**
 * Resolve TFC 1.21.x heating output for a graded ore.
 * sourceKind is "small_ore_block", "poor", "normal", or "rich".
 * Amounts and melt temperature mirror HeatRecipes.addOres / metal profiles.
 */
export function getOreHeatingProfile(oreId,sourceKind,metalDatabase){
 const ore=getOreProcessingProfile(oreId);
 if(!ore||ore.type!=="graded")return null;
 const kind=String(sourceKind??"").toLowerCase();
 const amountMb=ORE_HEATING_OUTPUT_MB[kind];
 if(amountMb===undefined)return null;
 if(!metalDatabase||!Array.isArray(metalDatabase.metals))throw new TypeError("metalDatabase.metals is required");
 const metal=metalDatabase.metals.find(entry=>entry.id===ore.metal);
 if(!metal||!Number.isFinite(Number(ore.heatingTemperatureC)))return null;
 return Object.freeze({
  oreId:ore.id,
  metalId:ore.metal,
  sourceKind:kind,
  fluidId:"tfc:metal/"+ore.metal,
  amountMb,
  temperatureC:Number(ore.heatingTemperatureC)
 });
}

/** Returns all four official heating profiles for every metal-bearing ore. */
export function getOreHeatingProfiles(metalDatabase){
 const results=[];
 for(const ore of ORE_DATA.ores){
  if(ore.type!=="graded")continue;
  for(const sourceKind of Object.keys(ORE_HEATING_OUTPUT_MB)){
   const profile=getOreHeatingProfile(ore.id,sourceKind,metalDatabase);
   if(profile)results.push(profile);
  }
 }
 return results;
}
