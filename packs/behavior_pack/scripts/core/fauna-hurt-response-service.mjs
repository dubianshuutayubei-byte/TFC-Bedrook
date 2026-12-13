/** Species whose official TFC Java classes broadcast a flee response after taking damage. */
const HURT_FLEE_SPECIES=Object.freeze([
  "alpaca","bactrian_camel","bongo","caribou","chicken","cow","deer",
  "donkey","dromedary_camel","duck","gazelle","goat","grouse","horse",
  "musk_ox","peafowl","pheasant","pig","quail","rabbit","sheep","turkey","yak"
]);
const HURT_FLEE_SET=new Set(HURT_FLEE_SPECIES);

export function shouldFaunaFleeWhenHurt(species){
  return HURT_FLEE_SET.has(String(species??""));
}

export function getFaunaHurtFleeSpecies(){
  return [...HURT_FLEE_SPECIES];
}
