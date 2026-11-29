import { getTfcRockBlockId } from "./rock-strata-profiles.mjs";
import { sampleOreVeinPlacementChance } from "./ore-vein-geometry.mjs";
import { getOreVeinProfile, getOreVeinProfiles, getEligibleOreVeinProfiles } from "./ore-vein-profiles.mjs";
export function selectRockLayer(profile, depth) {
  const layers = [...(profile.layers ?? [])].sort((a, b) => a.minDepth - b.minDepth);
  const layer = layers.find((entry) => depth >= entry.minDepth && depth <= entry.maxDepth);
  return layer?.rock ?? profile.defaultRock ?? "minecraft:stone";
}

export function evaluateOreProspecting(vein, sample) {
  if (!vein || !sample) return { found: false, abundance: "none", confidence: 0 };
  if (vein.hostRock && vein.hostRock !== sample.rock) return { found: false, abundance: "none", confidence: 0 };
  const distance = Math.max(0, Number(sample.distance ?? 0));
  const radius = Math.max(1, Number(vein.radius ?? 1));
  if (distance > radius) return { found: false, abundance: "none", confidence: 0 };
  const confidence = Math.max(0, 1 - distance / (radius + 1));
  const amount = Number(vein.abundance ?? 0) * confidence;
  const abundance = amount >= 70 ? "very_large" : amount >= 40 ? "large" : amount >= 15 ? "small" : "trace";
  return { found: amount > 0, abundance: amount > 0 ? abundance : "none", confidence };
}

export function classifyTerrain(elevation, slope, ruggedness = 0) {
  if (elevation < 0) return "ocean";
  if (elevation < 8 && slope < 0.08) return "coast";
  if (elevation > 150 && slope > 0.45) return "mountain";
  if (elevation > 90 && ruggedness > 0.6) return "highlands";
  if (slope > 0.25) return "hills";
  return "plains";
}

export function summarizeOreSamples(counts) {
  if (!counts || typeof counts !== "object" || Array.isArray(counts)) throw new TypeError("counts must be an object");
  return Object.entries(counts)
    .filter(([, count]) => Number.isFinite(Number(count)) && Number(count) > 0)
    .map(([ore, count]) => {
      const amount = Math.floor(Number(count));
      const abundance = amount >= 80 ? "very_large"
        : amount >= 40 ? "large"
        : amount >= 20 ? "medium"
        : amount >= 10 ? "small"
        : "trace";
      return { ore, count: amount, abundance, confidence: 1 };
    })
    .sort((a, b) => b.count - a.count || a.ore.localeCompare(b.ore));
}

/** Select a local TFC rock layer by depth below the surface. */
export function selectRockColumnLayer(profile, depth){
 const value=Number(depth);
 if(!Number.isFinite(value)||value<0)return profile?.defaultRock??"minecraft:stone";
 const layers=Array.isArray(profile?.layers)?profile.layers:[];
 const ordered=layers.filter(entry=>Number.isFinite(Number(entry.minDepth))&&Number.isFinite(Number(entry.maxDepth))&&Number(entry.maxDepth)>=Number(entry.minDepth)).sort((a,b)=>Number(a.minDepth)-Number(b.minDepth));
 const layer=ordered.find(entry=>value>=Number(entry.minDepth)&&value<=Number(entry.maxDepth));
 return layer?.rock??profile?.defaultRock??"minecraft:stone";
}

/** Evaluate source-data eligibility only; this is not a Bedrock placement roll. */
export function evaluateOreVeinPlacement(veinId, sample = {}) {
  const profile = getOreVeinProfile(veinId);
  if (!profile) return { eligible: false, reason: "unknown_vein", profile: null };
  const sourceY = Number(sample.sourceY);
  if (!Number.isFinite(sourceY)) return { eligible: false, reason: "missing_source_y", profile };
  if (sourceY < profile.minY || sourceY > profile.maxY) return { eligible: false, reason: "outside_vertical_range", profile };
  const hostRock = String(sample.hostRock ?? "").toLowerCase();
  if (profile.hostRocks.length > 0 && !profile.hostRocks.includes(hostRock)) {
    return { eligible: false, reason: "unsupported_host_rock", profile };
  }
  const biomeTags = Array.isArray(sample.biomeTags) ? sample.biomeTags.map(String) : [];
  const placementGroup = String(sample.placementGroup ?? "");
  if (placementGroup && !profile.placementGroups.includes(placementGroup)) {
    return { eligible: false, reason: "unsupported_placement_group", profile };
  }
  if (profile.placementGroups.includes("kaolin") && placementGroup !== "kaolin" && !biomeTags.includes("tfc:kaolin_clay_spawns_in")) {
    return { eligible: false, reason: "missing_biome_tag", profile };
  }
  return { eligible: true, reason: null, profile };
}
export { getOreVeinProfile, getOreVeinProfiles, getEligibleOreVeinProfiles };

export function resolveOreReplacementOptions(profile,hostBlockId){
 if(!profile||!Array.isArray(profile.replacementGroups))return [];
 const id=String(hostBlockId??"");
 return profile.replacementGroups.filter(group=>group.replace.includes(id)).flatMap(group=>group.with);
}
export function chooseOreReplacementBlock(profile,hostBlockId,random=Math.random){
 const options=resolveOreReplacementOptions(profile,hostBlockId).filter(option=>typeof option.block==="string"&&Number(option.weight??1)>0&&Number.isFinite(Number(option.weight??1)));
 if(options.length===0)return null;
 if(typeof random!=="function")throw new TypeError("random must be a function");
 const roll=Number(random());
 if(!Number.isFinite(roll)||roll<0||roll>=1)throw new RangeError("random must return a number in [0, 1)");
 const total=options.reduce((sum,option)=>sum+Number(option.weight??1),0);
 let cursor=roll*total;
 for(const option of options){cursor-=Number(option.weight??1);if(cursor<0)return option.block;}
 return options[options.length-1].block;
}

/**
 * Resolve the host rock at a surface-relative depth, then apply the official
 * vein host/Java-Y/placement-group eligibility rules. This does not place blocks.
 */
export function evaluateOreVeinInRockColumn(veinId,rockColumn,{
 depth,sourceY,placementGroup,biomeTags=[]
}={}){
 const rock=selectRockColumnLayer(rockColumn,depth);
 const layer=(rockColumn?.layers??[]).find(entry=>depth>=entry.minDepth&&depth<=entry.maxDepth);
 const blockId=layer?.blockId??(rock==="minecraft:stone"?rock:getTfcRockBlockId(rock));
 const eligibility=evaluateOreVeinPlacement(veinId,{sourceY,hostRock:rock,placementGroup,biomeTags});
 const replacementOptions=resolveOreReplacementOptions(eligibility.profile,blockId);
 return {...eligibility,host:{rock,blockId,depth:Number(depth),layerIndex:layer?.index??null},replacementOptions};
}

/**
 * Combines source vein geometry with regional host-rock and source-Y checks.
 * The returned chance is not rolled and no world blocks are modified.
 */
export function evaluateOreVeinBlockCandidate(veinId,shape,rockColumn,{
 depth,sourceY,placementGroup,biomeTags=[],x=0,y=0,z=0,edgeNoise=0
}={}){
 const geology=evaluateOreVeinInRockColumn(veinId,rockColumn,{depth,sourceY,placementGroup,biomeTags});
 if(!geology.eligible)return {...geology,candidate:false,chance:0,reason:geology.reason};
 const chance=sampleOreVeinPlacementChance(veinId,shape,x,y,z,edgeNoise);
 const hasReplacement=geology.replacementOptions.length>0;
 const candidate=chance>0&&hasReplacement;
 return {...geology,candidate,chance,reason:candidate?null:chance===0?"outside_vein_shape":"missing_replacement_rule"};
}

/**
 * Maps registered TFC ore/deposit output blocks to their mineral key for
 * prospecting. Rock dikes, gravel, and host-rock blocks are intentionally
 * excluded so the survey reports ores rather than geology filler.
 */
export function getProspectingOreBlockMap(){
 const result={};
 const gradePrefix=/^(poor|normal|rich)_/;
 for(const vein of getOreVeinProfiles()){
  for(const group of vein.replacementGroups??[]){
   for(const output of group.with??[]){
    const block=String(output.block??"");
    let mineral=null;
    if(block.startsWith("tfc:ore/")){
     const parts=block.split("/");
     mineral=parts[1]?.replace(gradePrefix,"")??null;
    }else if(block.startsWith("tfc:deposit/")){
     mineral=block.split("/")[1]??null;
    }else if(["tfc:bituminous_coal","tfc:lignite","tfc:halite"].includes(block)){
     mineral=block.slice("tfc:".length);
    }
    if(mineral)result[block]=mineral;
   }
  }
  // TFC indicator blocks include genuine small-ore blocks as well as non-ore
  // indicators (for example blood lily). Only small-ore block IDs are added
  // to the prospecting ore map; plant indicators remain a separate signal.
  for(const indicatorBlock of vein.indicator?.blocks??[]){
   if(!indicatorBlock.startsWith("tfc:ore/small_"))continue;
   const mineral=indicatorBlock.slice("tfc:ore/small_".length);
   if(mineral)result[indicatorBlock]=mineral;
  }
 }
 return Object.freeze(result);
}


/**
 * Resolve one deterministic-testable ore block placement decision.
 * The first random draw is the geometric placement roll; the second selects
 * among source replacement outputs using their declared weights. Callers
 * still own chunk seeding, coordinate iteration, and actual dimension writes.
 */
export function resolveOreVeinBlockPlacement(veinId,shape,rockColumn,options={}){
 const {random=Math.random,...sample}=options;
 if(typeof random!=="function")throw new TypeError("random must be a function");
 const evaluation=evaluateOreVeinBlockCandidate(veinId,shape,rockColumn,sample);
 if(!evaluation.candidate)return {...evaluation,placed:false,blockId:null};
 const placementRoll=Number(random());
 if(!Number.isFinite(placementRoll)||placementRoll<0||placementRoll>=1)throw new RangeError("random must return a number in [0, 1)");
 if(placementRoll>=evaluation.chance)return {...evaluation,placed:false,blockId:null,reason:"placement_roll_failed"};
 const blockId=chooseOreReplacementBlock(evaluation.profile,evaluation.host.blockId,random);
 if(!blockId)return {...evaluation,placed:false,blockId:null,reason:"missing_replacement_rule"};
 return {...evaluation,placed:true,blockId,reason:null};
}
