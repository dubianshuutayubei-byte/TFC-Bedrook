import { getOreVeinProfile } from "./ore-vein-profiles.mjs";

function checkedRandom(random){
 if(typeof random!=="function")throw new TypeError("random must be a function");
 const value=Number(random());
 if(!Number.isFinite(value)||value<0||value>=1)throw new RangeError("random must return a number in [0, 1)");
 return value;
}
function uniform(random,min,max){return min+checkedRandom(random)*(max-min);}
function triangle(random,radius){return (checkedRandom(random)-checkedRandom(random))*radius;}
function clampedMap(value,inMin,inMax,outMin,outMax){
 const denominator=inMax-inMin;
 const t=denominator===0?0:Math.max(0,Math.min(1,(value-inMin)/denominator));
 return outMin+(outMax-outMin)*t;
}
function resolveProfile(profileOrId){
 const profile=typeof profileOrId==="string"?getOreVeinProfile(profileOrId):profileOrId;
 if(!profile||!["disc","cluster","pipe","kaolin_disc"].includes(profile.type))throw new RangeError("unknown or unsupported ore vein profile");
 return profile;
}

/**
 * Creates the shape parameters used by the TFC 1.21.x vein families.
 * Randomness is injected so callers can supply a world-seed-based generator.
 */
export function createOreVeinShape(profileOrId,random=Math.random){
 const profile=resolveProfile(profileOrId);
 if(profile.type==="disc"||profile.type==="kaolin_disc"){
  const count=3+Math.floor(checkedRandom(random)*5); // source range [3, 8)
  const radius=0.5*profile.size;
  const balls=[];
  for(let i=0;i<count;i++)balls.push({
   x:triangle(random,radius),z:triangle(random,radius),
   weight:uniform(random,0.1*profile.size,0.3*profile.size)
  });
  return {type:profile.type,balls};
 }
 if(profile.type==="cluster"){
  const count=5+Math.floor(checkedRandom(random)*2); // source range [5, 7)
  const radius=0.5*profile.size;
  const balls=[];
  for(let i=0;i<count;i++)balls.push({
   x:triangle(random,radius),y:triangle(random,radius),z:triangle(random,radius),
   weight:uniform(random,0,0.3*profile.size)
  });
  return {type:"cluster",balls};
 }
 const angle=checkedRandom(random)*Math.PI*2;
 const sign=profile.sign<checkedRandom(random)?1:-1;
 return {
  type:"pipe",sign,skewX:Math.cos(angle),skewZ:Math.sin(angle),
  skew:uniform(random,profile.minSkew,1+profile.maxSkew),
  slant:uniform(random,profile.minSlant,1+profile.maxSlant)
 };
}
function sample2D(balls,x,z){
 let field=0;
 for(const ball of balls){
  const dx=x-ball.x,dz=z-ball.z,distanceSquared=dx*dx+dz*dz;
  if(distanceSquared===0)return Infinity;
  field+=ball.weight*Math.abs(ball.weight)/distanceSquared;
 }
 return field;
}
function inside3D(balls,x,y,z){
 let field=0;
 for(const ball of balls){
  const dx=x-ball.x,dy=y-ball.y,dz=z-ball.z,distanceSquared=dx*dx+dy*dy+dz*dz;
  field+=ball.weight*Math.abs(ball.weight)/distanceSquared;
  if(field>1)return true;
 }
 return false;
}
/** Returns the source feature's per-block placement chance before host replacement. */
export function sampleOreVeinPlacementChance(profileOrId,shape,x,y,z,edgeNoise=0){
 const profile=resolveProfile(profileOrId),dx=Number(x),dy=Number(y),dz=Number(z);
 if(!shape||shape.type!==profile.type||![dx,dy,dz].every(Number.isFinite))return 0;
 if(profile.type==="cluster")return inside3D(shape.balls,dx,dy,dz)?profile.density:0;
 if(profile.type==="disc"||profile.type==="kaolin_disc"){
  if(Math.abs(dy)>profile.height)return 0;
  const field=sample2D(shape.balls,dx,dz);
  if(field<=1)return 0;
  if(profile.type==="kaolin_disc")return profile.density*clampedMap(field,2,1,1,0.6);
  return profile.density*
   clampedMap(Math.abs(dy),0.7*profile.height,profile.height,1,0.4)*
   clampedMap(field,2,1,1,0.6);
 }
 const yScaled=dy/profile.height;
 const shiftedX=dx+shape.skew*shape.skewX*yScaled;
 const shiftedZ=dz+shape.skew*shape.skewZ*yScaled;
 const yFactor=shape.sign*yScaled+0.5;
 let trueRadius=profile.radius*(1-yFactor)+(profile.radius-shape.slant)*yFactor+(Number.isFinite(Number(edgeNoise))?Number(edgeNoise):0);
 const absY=Math.abs(dy);
 if(absY>=(profile.height??0))return 0;
 const taperStart=profile.height-3*profile.radius;
 if(absY>taperStart){
  const span=profile.height-taperStart;
  const progress=span===0?1:(absY-taperStart)/span;
  trueRadius=trueRadius+(-profile.radius-trueRadius)*progress;
 }
 return shiftedX*shiftedX+shiftedZ*shiftedZ<trueRadius*trueRadius?profile.density:0;
}

/**
 * Enumerates candidate coordinates whose source vein shape has non-zero
 * placement chance. This is geometry-only: host replacement and RNG rolls
 * must be applied by the caller.
 */
export function enumerateOreVeinCandidates(profileOrId,shape,bounds,edgeNoise=0){
 const profile=resolveProfile(profileOrId);
 if(!bounds||![bounds.minX,bounds.maxX,bounds.minY,bounds.maxY,bounds.minZ,bounds.maxZ].every(Number.isInteger)) {
  throw new TypeError("bounds must contain integer min/max coordinates");
 }
 if(bounds.minX>bounds.maxX||bounds.minY>bounds.maxY||bounds.minZ>bounds.maxZ)throw new RangeError("bounds minimum must not exceed maximum");
 const candidates=[];
 for(let y=bounds.minY;y<=bounds.maxY;y++){
  for(let z=bounds.minZ;z<=bounds.maxZ;z++){
   for(let x=bounds.minX;x<=bounds.maxX;x++){
    const chance=sampleOreVeinPlacementChance(profile,shape,x,y,z,edgeNoise);
    if(chance>0)candidates.push({x,y,z,chance});
   }
  }
 }
 return candidates;
}
