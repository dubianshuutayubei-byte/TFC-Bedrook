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
const ROCK_BLOCK_VARIANTS=new Set(["raw","hardened","gravel","cobble"]);
export function getTfcRockBlockId(rock,variant="raw"){
 const id=String(rock??"").toLowerCase(),kind=String(variant??"").toLowerCase();
 if(!TFC_ROCK_TYPES[id])throw new RangeError("unknown TFC rock: "+id);
 if(!ROCK_BLOCK_VARIANTS.has(kind))throw new RangeError("unsupported TFC rock block variant: "+kind);
 return "tfc:rock/"+kind+"/"+id;
}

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
  layers.push({minDepth:depth,maxDepth:depth+thickness-1,rock:current,blockId:getTfcRockBlockId(current),category:getRockCategory(current)});
  depth+=thickness;
  if(index<count-1){const candidates=getUnderlyingRockCandidates(current);if(candidates.length)current=candidates[Math.floor(checkedRandom(random)*candidates.length)];}
 }
 return {surfaceRock:surface,layers,depth:depth-1};
}

/**
 * The graph and weighted root pools below mirror the 1.21.x overworld preset.
 * Each chosen rock points to the next layer group; "bottom" resolves to the
 * source preset's basal rock pool. This preserves TFC's graph model instead
 * of approximating all strata as a flat rock-to-rock lookup.
 */
export const TFC_ROCK_LAYER_SETTINGS = Object.freeze({
 bottom:["gneiss","schist","diorite","granite","gabbro"],
 land:["sedimentary","sedimentary","sedimentary","igneous_extrusive"],
 ocean_floor:["igneous_extrusive"],
 volcanic:["igneous_extrusive","igneous_extrusive_x2","igneous_intrusive"],
 uplift:["uplift","uplift","uplift","sedimentary"],
 layers:{
  felsic:{granite:"bottom"},
  intermediate:{diorite:"bottom"},
  mafic:{gabbro:"bottom"},
  igneous_extrusive:{andesite:"intermediate",basalt:"mafic",dacite:"intermediate",rhyolite:"felsic"},
  igneous_extrusive_x2:{andesite:"igneous_extrusive",basalt:"igneous_extrusive",dacite:"igneous_extrusive",rhyolite:"igneous_extrusive"},
  igneous_intrusive:{diorite:"intermediate",gabbro:"mafic",granite:"felsic"},
  high_grade:{gneiss:"bottom",schist:"bottom"},
  low_grade:{phyllite:"high_grade",slate:"high_grade"},
  marble:{marble:"bottom"},
  quartzite:{quartzite:"bottom"},
  sedimentary:{chalk:"marble",chert:"quartzite",claystone:"low_grade",conglomerate:"low_grade",dolomite:"marble",limestone:"marble",shale:"low_grade"},
  uplift:{diorite:"low_grade",gabbro:"low_grade",gneiss:"high_grade",granite:"low_grade",marble:"bottom",phyllite:"high_grade",quartzite:"bottom",schist:"high_grade",slate:"high_grade"}
 }
});

export function sampleTfcRockStrata(regionType,{layerCount=3,random=Math.random}={}){
 const root=TFC_ROCK_LAYER_SETTINGS[regionType];
 if(!Array.isArray(root)||root.length===0)throw new RangeError("unknown TFC rock region type: "+regionType);
 const count=Math.max(1,Math.min(16,Math.floor(Number(layerCount)||1)));
 const pick=list=>list[Math.floor(checkedRandom(random)*list.length)];
 let group=pick(root);
 const layers=[];
 for(let index=0;index<count;index++){
  let rock,nextGroup;
  if(group==="bottom"){
   rock=pick(TFC_ROCK_LAYER_SETTINGS.bottom);nextGroup="bottom";
  }else{
   const choices=TFC_ROCK_LAYER_SETTINGS.layers[group];
   if(!choices)throw new Error("invalid TFC rock layer group: "+group);
   const ids=Object.keys(choices);rock=pick(ids);nextGroup=choices[rock];
  }
  layers.push({index,depthBand:index,rock,blockId:getTfcRockBlockId(rock),category:getRockCategory(rock)});
  group=nextGroup;
 }
 return {regionType,layers};
}

/**
 * Mirrors ChooseRocks.findClosestType from TFC 1.21.x.
 * neighborhood points use integer offsets from the center region point.
 */
export function chooseTfcRockRegionType(center={},neighborhood=[]){
 let type=center.land===true?"land":"ocean_floor";
 let minDistance=Number.MAX_SAFE_INTEGER;
 for(const point of neighborhood){
  if(!point||!Number.isInteger(point.dx)||!Number.isInteger(point.dz))continue;
  if(Math.abs(point.dx)>2||Math.abs(point.dz)>2)continue;
  const distance=Math.abs(point.dx)+Math.abs(point.dz);
  if(distance>=minDistance)continue;
  if((point.island===true&&distance<4)||Number(point.hotSpotAge??0)>0||point.volcanic===true){
   type="volcanic";minDistance=distance;
  }else if((point.mountain===true||point.coastalMountain===true)&&distance<3){
   type="uplift";minDistance=distance;
  }
 }
 return type;
}

/**
 * Converts the official regional rock-layer graph into a contiguous local
 * column. Layer thickness is an explicit Bedrock adaptation parameter.
 */
export function createTfcRockColumnProfile(regionType,{
 layerCount=3,layerThickness=48,thicknessVariance=0,random=Math.random
}={}){
 const source=sampleTfcRockStrata(regionType,{layerCount,random});
 const base=Math.floor(Number(layerThickness));
 const variance=Math.floor(Number(thicknessVariance));
 if(!Number.isFinite(base)||base<1)throw new RangeError("layerThickness must be a positive finite number");
 if(!Number.isFinite(variance)||variance<0)throw new RangeError("thicknessVariance must be a non-negative finite number");
 let depth=0;
 const layers=source.layers.map((entry,index)=>{
  const offset=variance===0?0:Math.floor(checkedRandom(random)*(variance*2+1))-variance;
  const thickness=Math.max(1,base+offset);
  const layer={index,minDepth:depth,maxDepth:depth+thickness-1,thickness,rock:entry.rock,blockId:getTfcRockBlockId(entry.rock),category:entry.category,sourceDepthBand:entry.depthBand};
  depth+=thickness;
  return layer;
 });
 return {regionType,surfaceRock:layers[0].rock,layers,depth:depth-1};
}
