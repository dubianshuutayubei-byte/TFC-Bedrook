/** TFC foxes forage seasonal berry bushes, not hand-fed item diets. */
const FOX_BERRY_PLANTS=Object.freeze([
 "cranberry","blackberry","raspberry","blueberry","elderberry","snowberry",
 "bunchberry","gooseberry","cloudberry","strawberry","wintergreen_berry"
]);
const FOX_BERRY_BLOCKS=Object.freeze(Object.fromEntries(
 FOX_BERRY_PLANTS.map(id=>["tfc:plant/"+id+"_bush",id])
));

export function getFoxForagePlantId(blockTypeId){
 const id=String(blockTypeId??"");
 return Object.prototype.hasOwnProperty.call(FOX_BERRY_BLOCKS,id)?FOX_BERRY_BLOCKS[id]:null;
}

export function getFoxForagePlantIds(){
 return [...FOX_BERRY_PLANTS];
}

export function isFoxForageTarget(blockTypeId,lifecycle){
 return getFoxForagePlantId(blockTypeId)!==null&&String(lifecycle)==="fruiting";
}
