/** Low-strength same-species schooling approximation for the official TFC freshwater fish roster. */
export const FAUNA_SCHOOL_SPECIES = Object.freeze([
 "bluegill","crappie","lake_trout","largemouth_bass","rainbow_trout","salmon",
 "smallmouth_bass","northern_pike","burbot","arctic_char","muksun","tilapia",
 "spotted_gudgeon","peacock_bass","pacu","red_piranha"
]);
const schoolSpeciesSet = new Set(FAUNA_SCHOOL_SPECIES);
const SCHOOL_RANGE = Object.freeze({ minimumDistance: 2, maximumDistance: 10, impulseScale: 0.012 });

export function getFaunaSchoolingRange(species) {
 return schoolSpeciesSet.has(String(species)) ? SCHOOL_RANGE : null;
}

export function getFaunaSchoolingVector(origin, neighbors, { species, minimumDistance = 2, maximumDistance = 10 } = {}) {
 if (!origin || !species || !schoolSpeciesSet.has(String(species)) || !Array.isArray(neighbors)) return null;
 const ox=Number(origin.x), oy=Number(origin.y), oz=Number(origin.z);
 if (![ox,oy,oz].every(Number.isFinite)) return null;
 let x=0,y=0,z=0,count=0;
 for(const candidate of neighbors){
  if(!candidate||candidate.species!==species||!candidate.location)continue;
  const cx=Number(candidate.location.x),cy=Number(candidate.location.y),cz=Number(candidate.location.z);
  if(![cx,cy,cz].every(Number.isFinite))continue;
  const dx=cx-ox,dy=cy-oy,dz=cz-oz,distance=Math.hypot(dx,dy,dz);
  if(!Number.isFinite(distance)||distance<0.01||distance>maximumDistance)continue;
  x+=cx;y+=cy;z+=cz;count++;
 }
 if(count===0)return null;
 const dx=x/count-ox,dy=y/count-oy,dz=z/count-oz,distance=Math.hypot(dx,dy,dz);
 if(!Number.isFinite(distance)||distance<=minimumDistance)return null;
 const strength=Math.min(1,(distance-minimumDistance)/Math.max(1,maximumDistance-minimumDistance));
 return Object.freeze({x:dx/distance*strength,y:dy/distance*strength,z:dz/distance*strength,groupSize:count+1});
}
