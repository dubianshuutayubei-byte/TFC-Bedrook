/** Species whose official TFC Java classes use PreyAi hurt-response behavior. */
const HURT_FLEE_SPECIES=Object.freeze([
  "alpaca","bongo","caribou","chicken","cow","deer","duck","gazelle",
  "goat","grouse","musk_ox","peafowl","pheasant","pig","quail","sheep","turkey","yak"
]);
const HURT_FLEE_SET=new Set(HURT_FLEE_SPECIES);

export function shouldFaunaFleeWhenHurt(species){
  return HURT_FLEE_SET.has(String(species??""));
}

export function getFaunaHurtFleeSpecies(){
  return [...HURT_FLEE_SPECIES];
}
