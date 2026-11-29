/** Bedrock-safe aquatic sampling helpers. They only classify blocks actually observed by the caller. */
export function isWaterBlock(block){
 if(!block)return false;
 if(block.isLiquid===true)return true;
 const id=String(block.typeId??"").toLowerCase();
 return id==="minecraft:water"||id==="minecraft:flowing_water";
}

/**
 * Measures the contiguous vertical water column around a sampled block.
 * This is local column depth, not ocean bathymetry or salinity.
 * getBlock must be a caller-provided dimension.getBlock adapter.
 */
export function sampleLocalWaterColumn(getBlock,{x,y,z,maxSteps=40}={}){
 if(typeof getBlock!=="function"||![x,y,z].every(Number.isFinite))return{inWater:false,depth:0,surfaceY:null,bottomY:null,sampled:0};
 const limit=Math.max(0,Math.min(40,Math.floor(Number(maxSteps)||0)));
 let center;
 try{center=getBlock({x:Math.floor(x),y:Math.floor(y),z:Math.floor(z)});}catch{return{inWater:false,depth:0,surfaceY:null,bottomY:null,sampled:0};}
 if(!isWaterBlock(center))return{inWater:false,depth:0,surfaceY:null,bottomY:null,sampled:1};
 let surfaceY=Math.floor(y),bottomY=Math.floor(y),sampled=1;
 for(let step=1;step<=limit;step++){
  let block=null;try{block=getBlock({x:Math.floor(x),y:Math.floor(y)+step,z:Math.floor(z)});}catch{break;}
  sampled++;if(!isWaterBlock(block))break;surfaceY=Math.floor(y)+step;
 }
 for(let step=1;step<=limit;step++){
  let block=null;try{block=getBlock({x:Math.floor(x),y:Math.floor(y)-step,z:Math.floor(z)});}catch{break;}
  sampled++;if(!isWaterBlock(block))break;bottomY=Math.floor(y)-step;
 }
 return{inWater:true,depth:surfaceY-bottomY+1,surfaceY,bottomY,sampled};
}
