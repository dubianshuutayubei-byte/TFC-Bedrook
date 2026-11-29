/**
 * TFC 1.21.x rock taxonomy and Field Guide-derived vertical relationships.
 * Rock names/categories are source-derived; layer thickness and candidate selection
 * are Bedrock adaptation parameters, not a claim of byte-identical Java worldgen.
 */
export const TFC_ROCK_TYPES = Object.freeze({
 granite:{category:"igneous_intrusive",grade:"felsic"},
 diorite:{category:"igneous_intrusive",grade:"intermediate"},
 gabbro:{category:"igneous_intrusive",grade:"mafic"},
 shale:{category:"sedimentary"},
 claystone:{category:"sedimentary"},
 limestone:{category:"sedimentary"},
 conglomerate:{category:"sedimentary"},
 dolomite:{category:"sedimentary"},
 chert:{category:"sedimentary"},
 chalk:{category:"sedimentary"},
 tuff:{category:"sedimentary"},
 rhyolite:{category:"igneous_extrusive",grade:"felsic"},
 basalt:{category:"igneous_extrusive",grade:"mafic"},
 andesite:{category:"igneous_extrusive",grade:"intermediate"},
 dacite:{category:"igneous_extrusive",grade:"intermediate"},
 quartzite:{category:"metamorphic"},
 slate:{category:"metamorphic"},
 phyllite:{category:"metamorphic"},
 schist:{category:"metamorphic"},
 gneiss:{category:"metamorphic"},
 marble:{category:"metamorphic"}
});
const UNDERLYING_ROCKS = Object.freeze({
 rhyolite:["granite"], basalt:["gabbro"], andesite:["diorite"], dacite:["diorite"],
 shale:["slate","phyllite"], claystone:["slate","phyllite"], conglomerate:["slate","phyllite"],
 limestone:["marble"], dolomite:["marble"], chalk:["marble"], chert:["quartzite"],
 tuff:["slate","phyllite"], granite:["gneiss","schist"], diorite:["schist","gneiss"],
 gabbro:["schist","gneiss"], quartzite:["schist","gneiss"], slate:["phyllite","schist"],
 phyllite:["schist","gneiss"], schist:["gneiss"], gneiss:["gneiss"], marble:["marble","gneiss"]
});
function checkedRandom(random){
 if(typeof random!=="function")throw new TypeError("random must be a function");
 const value=Number(random());
 if(!Number.isFinite(value)||value<0||value>=1)throw new RangeError("random must return a number in [0, 1)");
 return value;
}
export function getRockCategory(rock){return TFC_ROCK_TYPES[String(rock??"").toLowerCase()]?.category??null;}
export function getUnderlyingRockCandidates(rock){return [...(UNDERLYING_ROCKS[String(rock??"").toLowerCase()]??[])];}
/** Depth is measured downward from the local surface (0 = surface). Thickness and candidate selection are Bedrock tuning values. */
export function createRockStrataProfile(surfaceRock,{layerCount=3,layerThickness=48,thicknessVariance=16,random=Math.random}={}){
 const surface=String(surfaceRock??"").toLowerCase();
 if(!TFC_ROCK_TYPES[surface])throw new RangeError("unknown TFC rock: "+surface);
 const count=Math.max(1,Math.min(8,Math.floor(Number(layerCount)||1)));
 const baseThickness=Math.max(1,Math.floor(Number(layerThickness)||48));
 const variance=Math.max(0,Math.floor(Number(thicknessVariance)||0));
 let current=surface,depth=0;const layers=[];
 for(let index=0;index<count;index++){
  const variation=variance===0?0:Math.floor(checkedRandom(random)*(variance*2+1))-variance;
  const thickness=Math.max(1,baseThickness+variation);
  layers.push({minDepth:depth,maxDepth:depth+thickness-1,rock:current,category:getRockCategory(current)});
  depth+=thickness;
  if(index<count-1){const candidates=getUnderlyingRockCandidates(current);if(candidates.length)current=candidates[Math.floor(checkedRandom(random)*candidates.length)];}
 }
 return {surfaceRock:surface,layers,depth:depth-1};
}
