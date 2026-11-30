/** Low-impact ground-pecking profiles for TFC ground-foraging birds. */
const GROUND_FORAGE_PROFILES=Object.freeze({
 chicken:Object.freeze({blocks:Object.freeze(["minecraft:short_grass","minecraft:tall_grass"]),cooldownTicks:1600,hungerReduction:8}),
 duck:Object.freeze({blocks:Object.freeze(["minecraft:short_grass","minecraft:tall_grass"]),cooldownTicks:1600,hungerReduction:8}),
 grouse:Object.freeze({blocks:Object.freeze(["minecraft:short_grass","minecraft:tall_grass"]),cooldownTicks:1600,hungerReduction:8}),
 peafowl:Object.freeze({blocks:Object.freeze(["minecraft:short_grass","minecraft:tall_grass"]),cooldownTicks:1800,hungerReduction:7}),
 pheasant:Object.freeze({blocks:Object.freeze(["minecraft:short_grass","minecraft:tall_grass"]),cooldownTicks:1600,hungerReduction:8}),
 quail:Object.freeze({blocks:Object.freeze(["minecraft:short_grass","minecraft:tall_grass"]),cooldownTicks:1400,hungerReduction:8}),
 turkey:Object.freeze({blocks:Object.freeze(["minecraft:short_grass","minecraft:tall_grass"]),cooldownTicks:1800,hungerReduction:8})
});

export function getFaunaGroundForageProfile(species){
 const key=String(species);
 return Object.prototype.hasOwnProperty.call(GROUND_FORAGE_PROFILES,key)?GROUND_FORAGE_PROFILES[key]:null;
}

export function getFaunaGroundForageSpecies(){
 return Object.keys(GROUND_FORAGE_PROFILES);
}
