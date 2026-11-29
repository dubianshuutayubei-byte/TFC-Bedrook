/** Bedrock-safe aquatic sampling helpers. Only observed water blocks count as water. */
export function isWaterBlock(block){
 if(!block)return false;
 const id=String(block.typeId??"").toLowerCase();
 if(id.includes("lava"))return false;
 if(id==="minecraft:water"||id==="minecraft:flowing_water")return true;
 return block.isLiquid===true&&id.includes("water");
}

/**
 * Measures the contiguous vertical water column around a sampled block.
 * This is local column depth, not ocean bathymetry, salinity, or sea-level depth.
 * Failed block reads are reported as incomplete; callers must not treat partial depth as exact.
 */
export function sampleLocalWaterColumn(getBlock,{x,y,z,maxSteps=40}={}){
 if(typeof getBlock!=="function"||![x,y,z].every(Number.isFinite))return{inWater:false,depth:0,surfaceY:null,bottomY:null,sampled:0,surfaceKnown:false,bottomKnown:false,complete:false};
 const limit=Math.max(0,Math.min(40,Math.floor(Number(maxSteps)||0)));
 const bx=Math.floor(x),by=Math.floor(y),bz=Math.floor(z);
 let center;
 try{center=getBlock({x:bx,y:by,z:bz});}catch{return{inWater:false,depth:0,surfaceY:null,bottomY:null,sampled:0,surfaceKnown:false,bottomKnown:false,complete:false};}
 if(center===undefined||center===null)return{inWater:false,depth:0,surfaceY:null,bottomY:null,sampled:1,surfaceKnown:false,bottomKnown:false,complete:false};
 if(!isWaterBlock(center))return{inWater:false,depth:0,surfaceY:null,bottomY:null,sampled:1,surfaceKnown:true,bottomKnown:true,complete:true};
 let surfaceY=by,bottomY=by,sampled=1,surfaceKnown=false,bottomKnown=false;
 for(let step=1;step<=limit;step++){
  let block;try{block=getBlock({x:bx,y:by+step,z:bz});}catch{break;}
  if(block===undefined||block===null)break;
  sampled++;if(!isWaterBlock(block)){surfaceKnown=true;break;}surfaceY=by+step;
 }
 for(let step=1;step<=limit;step++){
  let block;try{block=getBlock({x:bx,y:by-step,z:bz});}catch{break;}
  if(block===undefined||block===null)break;
  sampled++;if(!isWaterBlock(block)){bottomKnown=true;break;}bottomY=by-step;
 }
 return{inWater:true,depth:surfaceY-bottomY+1,surfaceY,bottomY,sampled,surfaceKnown,bottomKnown,complete:surfaceKnown&&bottomKnown};
}
