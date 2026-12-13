import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getFaunaPrey } from "../packs/behavior_pack/scripts/core/fauna-ecology-service.mjs";
import { getFaunaGroundForageProfile, getFaunaGroundForageSpecies } from "../packs/behavior_pack/scripts/core/fauna-ground-forage-service.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const folder=join(root,"packs/behavior_pack/entities");
const entities=readdirSync(folder).filter(name=>name.endsWith(".json")).map(name=>({
 name,
 entity:JSON.parse(readFileSync(join(folder,name),"utf8"))["minecraft:entity"]
}));
const familyOf=entry=>entry.entity.components?.["minecraft:type_family"]?.family??[];

test("all predator fauna have species-appropriate target selection and melee behavior",()=>{
 const predators=entities.filter(entry=>familyOf(entry).includes("tfc_predator"));
 assert.ok(predators.length>0,"no predator entities were registered");
 for(const entry of predators){
  const components=entry.entity.components??{};
  const target=components["minecraft:behavior.nearest_attackable_target"];
  assert.ok(target,entry.name+" lacks predator target selection");
  assert.ok(components["minecraft:behavior.melee_attack"],entry.name+" lacks its configured attack behavior");
  const targets=(target.entity_types??[]).map(value=>value.filters?.value);
  assert.ok(targets.length>0,entry.name+" has no configured prey target families");
 }
});


test("custom predator target families exactly match the species ecology graph",()=>{
 for(const entry of entities.filter(value=>familyOf(value).includes("tfc_predator"))){
  const species=entry.entity.description.identifier.split(":").pop();
  const expected=new Set(getFaunaPrey(species));
  const target=entry.entity.components?.["minecraft:behavior.nearest_attackable_target"];
  const customFamilies=(target?.entity_types??[]).map(value=>value.filters?.value).filter(value=>value?.startsWith("tfc_fauna_"));
  for(const family of customFamilies){
   const preySpecies=family.slice("tfc_fauna_".length);
   assert.ok(expected.has(preySpecies),entry.name+" targets non-prey species "+preySpecies);
  }
  for(const preySpecies of expected){
   const file=entities.find(value=>value.name===preySpecies+".json");
   if(!file)continue;
   if(familyOf(file).includes("tfc_fauna_"+preySpecies)){
    assert.ok(customFamilies.includes("tfc_fauna_"+preySpecies),entry.name+" must target registered prey "+preySpecies);
   }
  }
 }
});

test("predator target families avoid broad shared prey and livestock selectors",()=>{
 for(const entry of entities.filter(value=>familyOf(value).includes("tfc_predator"))){
  const target=entry.entity.components?.["minecraft:behavior.nearest_attackable_target"];
  const families=(target?.entity_types??[]).map(value=>value.filters?.value);
  assert.ok(!families.includes("tfc_prey"),entry.name+" must not target the broad tfc_prey family");
  assert.ok(!families.includes("tfc_livestock"),entry.name+" must not target the broad tfc_livestock family");
 }
});

test("terrestrial prey and livestock entities avoid predator-family mobs",()=>{
 const fishCatalog=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json"),"utf8"));
 const fishFiles=new Set(fishCatalog.entries.map(entry=>entry.id+".json"));
 const prey=entities.filter(entry=>(familyOf(entry).includes("tfc_prey")||familyOf(entry).includes("tfc_livestock"))&&!fishFiles.has(entry.name));
 assert.ok(prey.length>0,"no terrestrial prey or livestock entities were registered");
 for(const entry of prey){
  const components=entry.entity.components??{};
  const avoid=components["minecraft:behavior.avoid_mob_type"];
  assert.ok(avoid,entry.name+" lacks predator avoidance");
  assert.ok((avoid.entity_types??[]).some(value=>value.filters?.value==="tfc_predator"),entry.name+" does not avoid predator family");
 }
});

test("deer has a species-specific family for predator target selection",()=>{
 const deer=entities.find(entry=>entry.name==="deer.json");
 assert.ok(deer);
 assert.ok(familyOf(deer).includes("tfc_prey"));
 assert.ok(familyOf(deer).includes("tfc_fauna_deer"));
});

test("leopard seal ecology follows the official TFC small-fish prey tag",()=>{const prey=getFaunaPrey("leopard_seal");for(const id of ["cod","pufferfish","tropical_fish","salmon","rainbow_trout","lake_trout","bluegill","largemouth_bass","smallmouth_bass","crappie","arctic_char","burbot","peacock_bass","pacu","red_piranha","northern_pike","muksun","tilapia","spotted_gudgeon"])assert.ok(prey.includes(id),id);});

test("leopard seal and pond turtle use Bedrock amphibious movement and breathing",()=>{for(const id of ["leopard_seal","pond_turtle"]){const entity=JSON.parse(readFileSync(join(folder,id+".json"),"utf8"))["minecraft:entity"];const c=entity.components;assert.ok(c["minecraft:movement.amphibious"],id);assert.ok(c["minecraft:navigation.generic"]?.is_amphibious,id);assert.equal(c["minecraft:navigation.generic"].can_walk,true,id);assert.equal(c["minecraft:navigation.generic"].can_swim,true,id);assert.equal(c["minecraft:breathable"].breathes_air,true,id);assert.equal(c["minecraft:breathable"].breathes_water,true,id);}});
test("leopard seal targets only its registered fish prey families",()=>{const seal=entities.find(x=>x.name==="leopard_seal.json");const c=seal.entity.components;const targets=c["minecraft:behavior.nearest_attackable_target"].entity_types.map(x=>x.filters?.value);assert.ok(targets.includes("fish"));assert.ok(targets.includes("tfc_fauna_salmon"));assert.ok(c["minecraft:behavior.melee_attack"]);for(const id of ["arctic_char","burbot","bluegill","crappie","lake_trout","largemouth_bass","muksun","northern_pike","pacu","peacock_bass","red_piranha","spotted_gudgeon","tilapia","smallmouth_bass","rainbow_trout"]){const fish=entities.find(x=>x.name===id+".json");assert.ok(fish,id);assert.ok(familyOf(fish).includes("tfc_small_fish"),id);}});

test("bison uses a defensive ram response with a TFC-like cooldown window",()=>{const bison=entities.find(x=>x.name==="bison.json");const c=bison.entity.components;assert.ok(c["minecraft:behavior.hurt_by_target"]);const ram=c["minecraft:behavior.ram_attack"];assert.ok(ram);assert.deepEqual(ram.cooldown_range,{min:30,max:80});assert.equal(ram.min_ram_distance,4);assert.equal(ram.ram_distance,9);assert.equal(ram.knockback_force,2.5);});

test("armadillo has a damage-triggered defensive play-dead response as a Bedrock approximation of TFC rolling",()=>{const armadillo=entities.find(x=>x.name==="armadillo.json");const behavior=armadillo.entity.components["minecraft:behavior.play_dead"];assert.ok(behavior);assert.equal(behavior.duration,4);assert.equal(behavior.random_start_chance,1);assert.deepEqual(behavior.damage_sources,["entity_attack","projectile"]);});

import { getFaunaPredators, FAUNA_ECOLOGY } from "../packs/behavior_pack/scripts/core/fauna-ecology-service.mjs";
const roster=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/fauna-roster.json"),"utf8"));
const rosterIds=new Set(roster.species.map(entry=>typeof entry==="string"?entry:entry.id));

test("every predator-prey relationship references species in the official TFC roster",()=>{
 for(const [predator,profile] of Object.entries(FAUNA_ECOLOGY)){
  assert.ok(rosterIds.has(predator),`unknown predator species: ${predator}`);
  assert.ok(profile.prey.length>0,`${predator} has no prey`);
  assert.equal(new Set(profile.prey).size,profile.prey.length,`${predator} has duplicate prey`);
  for(const prey of profile.prey){
   assert.ok(rosterIds.has(prey),`${predator} references unknown prey ${prey}`);
   assert.ok(getFaunaPredators(prey).includes(predator),`reverse predator index missing ${predator} -> ${prey}`);
  }
 }
});

test("every predator and prey species in the ecology graph resolves to a runtime animal profile",()=>{
 const start=gameplayRuntime.indexOf("const ANIMAL_PROFILES={");
 const end=gameplayRuntime.indexOf("\n};",start);
 assert.ok(start>=0&&end>start,"ANIMAL_PROFILES declaration must exist");
 const block=gameplayRuntime.slice(start,end);
 const registered=new Set([...block.matchAll(/(?:speciesId"?\s*:\s*"?)([a-z0-9_]+)"?/g)].map(match=>match[1]));
 for(const [predator,profile] of Object.entries(FAUNA_ECOLOGY)){
  assert.ok(registered.has(predator),predator+" predator must resolve to animal runtime state");
  for(const preySpecies of profile.prey){
   assert.ok(registered.has(preySpecies),predator+" prey "+preySpecies+" must resolve to animal runtime state");
  }
 }
});

test("fauna prey queries return isolated arrays",()=>{
 const first=getFaunaPrey("leopard_seal");
 first.push("not_a_species");
 assert.equal(getFaunaPrey("leopard_seal").includes("not_a_species"),false);
});


const gameplayRuntime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
test("predator and prey runtime uses one bounded local entity query for both directions",()=>{
 const start=gameplayRuntime.indexOf("function runFaunaPredatorPreyInteraction(entity,profile,state,currentDay,nearbySnapshot=null){");
 const end=gameplayRuntime.indexOf("\nfunction animalTick(entity){",start);
 assert.ok(start>=0&&end>start,"runtime ecology handler must exist");
 const handler=gameplayRuntime.slice(start,end);
 assert.equal((handler.match(/dimension\.getEntities\(/g)??[]).length,1,"one local query must serve both hunting and fleeing");
 assert.match(handler,/getEntities\(\{location:entity\.location,maxDistance:5\}\)/);
 assert.match(handler,/getNearestFaunaCandidate\(entity,bySpecies\.get\(prey\)\?\?\[\],1\.8\)/,"hunting must retain its short strike range");
 assert.match(handler,/getNearestFaunaCandidate\(entity,bySpecies\.get\(predator\)\?\?\[\],5\)/,"flee response must retain its threat range");
 assert.match(handler,/bySpecies\.get\(prey\)/);
 assert.match(handler,/bySpecies\.get\(predator\)/);
 assert.doesNotMatch(handler,/for\(const (?:prey|predator)[^}]*getEntities/s,"must not query the world separately for each species");
});

test("all custom freshwater fish implement the shared TFC fish water and bucket contract", () => {
 const source=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json"),"utf8"));
 assert.equal(source.entries.length,16,"official freshwater fish source inventory must remain complete");
 const custom=source.entries;
 assert.equal(custom.length,16,"all official freshwater fish use TFC entity registrations");
 for(const fish of custom){
  const entity=JSON.parse(readFileSync(join(folder,fish.id+".json"),"utf8"))["minecraft:entity"];
  const components=entity.components??{};
  const family=components["minecraft:type_family"]?.family??[];
  assert.ok(family.includes("tfc_aquatic"),fish.id+" must be in the aquatic family");
  assert.ok(family.includes("tfc_small_fish"),fish.id+" must be in the shared small-fish family");
  assert.ok(components["minecraft:navigation.swim"],fish.id+" lacks swim navigation");
  assert.ok(components["minecraft:movement.swim"],fish.id+" lacks swim movement");
  assert.equal(components["minecraft:breathable"]?.breathes_air,false,fish.id+" must not breathe air");
  assert.equal(components["minecraft:breathable"]?.breathes_water,true,fish.id+" must breathe water");
  assert.ok(components["minecraft:bucketable"],fish.id+" lacks the shared fish bucket interaction");
  const spawn=JSON.parse(readFileSync(join(root,"packs/behavior_pack/spawn_rules",fish.id+".json"),"utf8"))["minecraft:spawn_rules"];
  const condition=spawn.conditions?.[0]??{};
  assert.ok(condition["minecraft:spawns_underwater"],fish.id+" must spawn underwater");
  assert.equal(condition["minecraft:biome_filter"],undefined,fish.id+" must not substitute ocean/river biome tags for TFC climate placement");
 }
});

test("all 16 official freshwater fish have custom entity and spawn registrations", () => {
 const source=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/official-freshwater-fish-profiles-1.21.1-4.2.16.json"),"utf8"));
 for(const fish of source.entries){
  const entity=entities.find(entry=>entry.name===fish.id+".json");
  assert.ok(entity,"missing entity "+fish.id);
  assert.equal(entity.entity.description.identifier,fish.identifier,fish.id+" must use official TFC entity ID");
  assert.ok(readFileSync(join(root,"packs/behavior_pack/spawn_rules",fish.id+".json"),"utf8"),"missing spawn rule "+fish.id);
  assert.ok(existsSync(join(root,"packs/resource_pack/entity",fish.id+".entity.json")),"missing client entity "+fish.id);
 }
 const salmon=source.entries.find(entry=>entry.id==="salmon");
 assert.equal(salmon.identifier,"tfc:salmon");
});

test("nearby predator-prey ecology runs on a separate player-centered 100-tick schedule",()=>{
 const start=gameplayRuntime.indexOf("function tickNearbyFaunaEcology(){");
 const end=gameplayRuntime.indexOf("\nexport function initializeGameplay(){",start);
 assert.ok(start>=0&&end>start,"nearby fauna ecology scheduler must exist");
 const scheduler=gameplayRuntime.slice(start,end);
 assert.ok(scheduler.includes("world.getAllPlayers()"));
 assert.ok(scheduler.includes('player.dimension.getEntities({location:player.location,maxDistance:36,families:["animal"]})'));
 assert.equal((scheduler.match(/player\.dimension\.getEntities\(/g)??[]).length,3,"animal-family, fish-family, and bounded native aquatic queries must build the shared ecology snapshot");
 assert.ok(scheduler.includes('player.dimension.getEntities({location:player.location,maxDistance:36,families:["fish"]})'),"vanilla fish must be included for crocodile and other aquatic predators");
 assert.ok(scheduler.includes("if(dx*dx+dy*dy+dz*dz>24*24)continue"),"keep the active AI radius at 24 blocks while sampling a 12-block neighbor margin");
 assert.ok(scheduler.includes("const key=entity.id??entity"),"entities seen by multiple players must be processed once");
 assert.ok(scheduler.includes("ANIMAL_PROFILES[entity.typeId]"),"only registered TFC animal profiles may be processed");
 assert.ok(scheduler.includes("const state=animalState(entity);if(!state)continue;runFaunaSocialCohesion(entity,profile,nearby);runFaunaPredatorPreyInteraction(entity,profile,state,currentAnimalDay(),nearby)"),"social and predator-prey AI must consume the shared entity snapshot");
 assert.ok(gameplayRuntime.includes("system.runInterval(()=>{try{tickNearbyFaunaEcology();}catch(error){console.warn(\"[TFC-Bedrook] nearby fauna ecology scheduler failed:\",error);}},100);"));
 const tickStart=gameplayRuntime.indexOf("function animalTick(entity){");
 const tickEnd=gameplayRuntime.indexOf("function animalInteract",tickStart);
 assert.ok(tickStart>=0&&tickEnd>tickStart,"animal state tick must exist");
 assert.equal(gameplayRuntime.slice(tickStart,tickEnd).includes("runFaunaPredatorPreyInteraction("),false,"per-animal state updates must not repeat the ecology entity query");

});


test("every fauna juvenile spawn event includes parent-follow behavior",()=>{
 const juvenileEntities=entities.filter(entry=>entry.entity.events?.["tfc:spawn_baby"]);
 assert.ok(juvenileEntities.length>=10,"expected the registered juvenile fauna roster");
 for(const entry of juvenileEntities){
  const groups=entry.entity.events["tfc:spawn_baby"].add?.component_groups??[];
  assert.ok(groups.length>0,entry.name+" has no juvenile component group");
  assert.ok(groups.some(group=>entry.entity.component_groups?.[group]?.["minecraft:behavior.follow_parent"]),entry.name+" juvenile does not follow its parent");
  const removed=entry.entity.events["tfc:grow_up"]?.remove?.component_groups??[];
  for(const group of groups)assert.ok(removed.includes(group),entry.name+" does not remove juvenile group on maturity");
 }
});


import { getFaunaCohesionVector, getFaunaSocialRange, FAUNA_SOCIAL_SPECIES, FAUNA_FLOCK_SPECIES } from "../packs/behavior_pack/scripts/core/fauna-social-service.mjs";

test("fauna cohesion gently centers eligible same-species groups without mixing species",()=>{
 assert.ok(FAUNA_SOCIAL_SPECIES.includes("caribou"));
 assert.ok(FAUNA_SOCIAL_SPECIES.includes("duck"));
 assert.equal(FAUNA_SOCIAL_SPECIES.includes("wolf"),false,"predators must not receive herd cohesion");
 const vector=getFaunaCohesionVector({x:0,z:0},[
  {species:"caribou",location:{x:8,z:0}},
  {species:"caribou",location:{x:10,z:0}},
  {species:"deer",location:{x:-10,z:0}}
 ],{species:"caribou"});
 assert.ok(vector);
 assert.ok(vector.x>0);
 assert.equal(vector.z,0);
 assert.equal(vector.groupSize,3);
 assert.equal(getFaunaCohesionVector({x:0,z:0},[{species:"deer",location:{x:8,z:0}}],{species:"caribou"}),null);
 assert.equal(getFaunaCohesionVector({x:0,z:0},[{species:"caribou",location:{x:3,z:0}}],{species:"caribou"}),null);
 assert.equal(getFaunaCohesionVector({x:0,z:0},[{species:"caribou",location:{x:13,z:0}}],{species:"caribou"}),null);
});

test("fauna cohesion ignores same-species animals separated by large vertical gaps",()=>{
 const vector=getFaunaCohesionVector({x:0,y:64,z:0},[
  {species:"caribou",location:{x:8,y:65,z:0}},
  {species:"caribou",location:{x:10,y:73,z:0}}
 ],{species:"caribou"});
 assert.ok(vector);
 assert.equal(vector.groupSize,2,"only the nearby vertical neighbor should count");
 assert.ok(vector.x>0);
 assert.equal(getFaunaCohesionVector({x:0,y:64,z:0},[
  {species:"caribou",location:{x:8,y:72,z:0}}
 ],{species:"caribou"}),null,"a herd on another floor must not pull this animal sideways");
});

test("nearby fauna scheduler applies throttled low-strength cohesion only to registered social species",()=>{
 const start=gameplayRuntime.indexOf("function runFaunaSocialCohesion(entity,profile,nearbySnapshot=null){");
 const end=gameplayRuntime.indexOf("\nfunction tickNearbyFaunaEcology(){",start);
 assert.ok(start>=0&&end>start,"social cohesion handler must exist");
 const handler=gameplayRuntime.slice(start,end);
 assert.ok(handler.includes("isFaunaSocialSpecies(species)"),"social eligibility must use the shared species registry");
 assert.ok(handler.includes('getDynamicProperty("tfc:social_cohesion_at")'));
 assert.ok(handler.includes("now-last<200"));
 assert.ok(handler.indexOf('entity.setDynamicProperty("tfc:social_cohesion_at",now)')<handler.indexOf("entity.dimension.getEntities"),"cooldown must be saved before querying so isolated animals do not rescan every scheduler tick");
 assert.ok(handler.includes("maxDistance:range.maximumDistance"));
 assert.ok(handler.includes("getFaunaCohesionVector"));
 assert.ok(handler.includes("entity.applyImpulse({x:vector.x*range.impulseScale,y:0,z:vector.z*range.impulseScale})"));
 assert.ok(gameplayRuntime.includes("const state=animalState(entity);if(!state)continue;runFaunaSocialCohesion(entity,profile,nearby);runFaunaPredatorPreyInteraction(entity,profile,state,currentAnimalDay(),nearby)"),"both AI systems must reuse the player-centered entity snapshot");
});


test("fauna cohesion ignores invalid coordinates and invalid distance thresholds",()=>{
 assert.equal(getFaunaCohesionVector({x:NaN,z:0},[{species:"caribou",location:{x:8,z:0}}],{species:"caribou"}),null);
 assert.equal(getFaunaCohesionVector({x:0,z:0},[{species:"caribou",location:{x:Infinity,z:0}}],{species:"caribou"}),null);
 assert.equal(getFaunaCohesionVector({x:0,z:0},[{species:"caribou",location:{x:8,z:0}}],{species:"caribou",minimumDistance:14,maximumDistance:12}),null);
});


import { getFaunaDietItems, hasFaunaDiet, hasFaunaDietItem, getFaunaDietSpecies } from "../packs/behavior_pack/scripts/core/fauna-diet-service.mjs";
const officialFoodTags=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/official-animal-food-tags-1.21.1-4.2.16.json"),"utf8"));

test("Bedrock animal diets exactly mirror all explicit official TFC food-tag equivalents",()=>{
 const expected={};
 for(const diet of officialFoodTags.diets)for(const species of diet.species)expected[species]=[...new Set(diet.bedrockFeedItems)];
 assert.deepEqual([...getFaunaDietSpecies()].sort(),Object.keys(expected).sort());
 for(const [species,items] of Object.entries(expected)){
  assert.deepEqual(getFaunaDietItems(species),items,species+" diet differs from official Bedrock equivalents");
  for(const itemId of items){
   assert.ok(itemId.startsWith("minecraft:")||itemId.startsWith("tfc:"),species+" has an unqualified item ID: "+itemId);
   if(itemId.startsWith("tfc:")){
    const file=join(root,"packs/behavior_pack/items",itemId.slice(4).replaceAll("/", "_")+".json");
    assert.ok(existsSync(file),species+" references missing TFC feed item "+itemId);
   }
  }
 }
});

test("species food lookup is isolated and unknown species do not inherit another diet",()=>{
 const chicken=getFaunaDietItems("chicken");
 chicken.push("tfc:unknown_food");
 assert.equal(hasFaunaDietItem("chicken","tfc:unknown_food"),false);
 assert.deepEqual(getFaunaDietItems("unlisted_species"),[]);
 for(const key of ["toString","constructor","__proto__"]) {
  assert.deepEqual(getFaunaDietItems(key),[],key+" must not resolve an inherited object property");
  assert.equal(hasFaunaDiet(key),false,key+" must not be treated as a registered species");
  assert.equal(hasFaunaDietItem(key,"minecraft:wheat"),false,key+" must not inherit food tags");
 }
 assert.equal(hasFaunaDietItem("pig","minecraft:cod"),true);
 assert.equal(hasFaunaDietItem("cow","minecraft:cod"),false);
});

test("animal dropped-food consumption prefers official species diet and retains legacy fallback for unlisted species",()=>{
 const start=gameplayRuntime.indexOf("function consumeDroppedAnimalFood(entity,profile,state){");
 const end=gameplayRuntime.indexOf("\nfunction findNearbyNestBox",start);
 assert.ok(start>=0&&end>start,"animal food consumer must exist");
 const handler=gameplayRuntime.slice(start,end);
 assert.ok(handler.includes("hasFaunaDiet(profile.speciesId)"));
 assert.ok(handler.includes("hasFaunaDietItem(profile.speciesId,stack.typeId)"));
 assert.ok(handler.includes("hasOfficialDiet?hasFaunaDietItem"));
 assert.ok(!handler.includes("getFaunaDietItems("));
});


test("animal forage scans and actual grazing have separate per-entity cooldowns",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 const start=runtime.indexOf("const forageNow=system.currentTick");
 const end=runtime.indexOf("\n try{const hp=entity.getComponent",start);
 assert.ok(start>=0&&end>start,"bounded forage scheduler must exist");
 const forage=runtime.slice(start,end);
 assert.ok(forage.includes('entity.getDynamicProperty("tfc:forage_scan_at")'));
 assert.ok(forage.includes("forageNow-lastForageScan>=200"),"local block scans must be throttled");
 assert.ok(forage.includes('entity.setDynamicProperty("tfc:forage_scan_at",forageNow)'));
 assert.ok(forage.includes('entity.getDynamicProperty("tfc:grazed_at")'));
 assert.ok(forage.includes("forageNow-lastGraze>=1200"),"plant consumption must be slower than local scans");
 assert.ok(forage.includes("state.hunger>=25"));
 assert.ok(forage.includes('forage.setType("minecraft:dirt")'));
 assert.ok(!forage.includes('minecraft:tallgrass'),"legacy invalid tallgrass identifier must not be used");
});


test("duck and quail temptation AI uses the exact official species diet",()=>{
 const official=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/official-animal-food-tags-1.21.1-4.2.16.json"),"utf8"));
 for(const species of ["duck","quail"]){
  const entity=JSON.parse(readFileSync(join(folder,species+".json"),"utf8"))["minecraft:entity"];
  const tempt=entity.components["minecraft:behavior.tempt"];
  assert.ok(tempt,species+" lacks food temptation behavior");
  assert.equal(tempt.priority,3);
  assert.equal(tempt.speed_multiplier,1);
  const expected=official.diets.find(diet=>diet.species.includes(species)).bedrockFeedItems;
  assert.deepEqual(tempt.items,expected,species+" temptation items must match official diet mapping");
 }
});

test("bird flocks use tighter cohesion distance and gentler impulses than large herds",()=>{
 for(const species of ["chicken","duck","grouse","peafowl","pheasant","quail","turkey"])assert.ok(FAUNA_FLOCK_SPECIES.includes(species),species);
 const flock=getFaunaSocialRange("duck"),herd=getFaunaSocialRange("caribou");
 assert.deepEqual(flock,{minimumDistance:2,maximumDistance:8,impulseScale:0.018});
 assert.deepEqual(herd,{minimumDistance:4,maximumDistance:12,impulseScale:0.025});
 assert.ok(gameplayRuntime.includes("getFaunaSocialRange(species)"));
 assert.ok(gameplayRuntime.includes("maxDistance:range.maximumDistance"),"nearby entity query must use the species-specific radius");
 assert.ok(gameplayRuntime.includes("minimumDistance:range.minimumDistance,maximumDistance:range.maximumDistance"),"cohesion vector must use the same species-specific bounds");
 assert.ok(gameplayRuntime.includes("vector.x*range.impulseScale"));
 assert.ok(gameplayRuntime.includes("vector.z*range.impulseScale"));
});



test("ground-foraging bird profiles cover the registered TFC bird roster without changing terrain",()=>{
 const expected=["chicken","duck","grouse","peafowl","pheasant","quail","turkey"];
 assert.deepEqual([...getFaunaGroundForageSpecies()].sort(),[...expected].sort());
 for(const species of expected){
  assert.ok(getFaunaGroundForageProfile(species),species+" needs a ground-forage profile");
  if(species!=="chicken")assert.ok(existsSync(join(folder,species+".json")),species+" custom entity file must exist");
  assert.ok(gameplayRuntime.includes('"speciesId":"'+species+'"')||gameplayRuntime.includes('speciesId:"'+species+'"'),species+" must be connected to animal runtime");
 }
 assert.equal(getFaunaGroundForageProfile("wolf"),null);
 assert.equal(getFaunaGroundForageProfile("bluegill"),null);
});

test("bird ground foraging is throttled, hunger-gated, and non-destructive",()=>{
 assert.ok(gameplayRuntime.includes("for(const y of [base.y+1,base.y,base.y-1])"),"ground forage scan must include grass above the animal foot level");
 for(const species of getFaunaGroundForageSpecies()){
  const profile=getFaunaGroundForageProfile(species);
  assert.deepEqual(profile.blocks,["minecraft:short_grass","minecraft:tall_grass"]);
  assert.ok(profile.cooldownTicks>=1400);
  assert.ok(profile.hungerReduction>0&&profile.hungerReduction<=10);
 }
 const start=gameplayRuntime.indexOf("const lastGroundForage=Number(entity.getDynamicProperty(\"tfc:ground_forage_at\")??-100000);");
 const end=gameplayRuntime.indexOf("\n   }",start)+5;
 assert.ok(start>=0&&end>start,"bird ground-foraging runtime must exist");
 const handler=gameplayRuntime.slice(start,end);
 assert.ok(handler.includes("state.hunger>=25"));
 assert.ok(handler.includes("groundForageCandidates.length"));
 assert.ok(handler.includes("groundForageProfile.cooldownTicks"));
 assert.ok(handler.includes("groundForageProfile.hungerReduction"));
 assert.ok(handler.includes('entity.setDynamicProperty("tfc:ground_forage_at",forageNow)'));
 assert.doesNotMatch(handler,/setType\(/,"ground pecking must not destroy or replace terrain blocks");
});


test("wild seed-eating birds follow the player only for their registered seed feed",()=>{
 for(const species of ["grouse","peafowl","pheasant","turkey"]){
  const entity=JSON.parse(readFileSync(join(folder,species+".json"),"utf8"))["minecraft:entity"];
  const tempt=entity.components?.["minecraft:behavior.tempt"];
  assert.ok(tempt,species+" must have a seed temptation behavior");
  assert.equal(tempt.priority,3);
  assert.equal(tempt.speed_multiplier,1);
  assert.deepEqual(tempt.items,["minecraft:wheat_seeds"]);
  assert.ok(gameplayRuntime.includes('"speciesId":"'+species+'"'),species+" must retain its runtime species profile");
 }
});


test("custom TFC fauna temptation lists exactly match official TFC food tags",()=>{
 for(const species of ["alpaca","bactrian_camel","dromedary_camel","musk_ox","yak","chicken","duck","quail","penguin","leopard_seal","pond_turtle"]){
  const entity=JSON.parse(readFileSync(join(folder,species+".json"),"utf8"))["minecraft:entity"];
  const tempt=entity.components?.["minecraft:behavior.tempt"];
  assert.ok(tempt,species+" must expose its official feed items as temptation");
  assert.equal(tempt.priority,3);
  assert.equal(tempt.speed_multiplier,1);
  assert.deepEqual(tempt.items,getFaunaDietItems(species));
 }
});


test("penguin has amphibious land-water movement and official fish attraction",()=>{
 const entity=JSON.parse(readFileSync(join(folder,"penguin.json"),"utf8"))["minecraft:entity"];
 const c=entity.components;
 assert.deepEqual(c["minecraft:breathable"],{total_supply:15,suffocate_time:0,breathes_air:true,breathes_water:true});
 assert.deepEqual(c["minecraft:movement.amphibious"],{max_turn:30});
 assert.equal(c["minecraft:navigation.generic"].can_walk,true);
 assert.equal(c["minecraft:navigation.generic"].can_swim,true);
 assert.equal(c["minecraft:navigation.generic"].is_amphibious,true);
 assert.ok(c["minecraft:behavior.move_to_water"]);
 assert.ok(c["minecraft:behavior.move_to_land"]);
 assert.deepEqual(c["minecraft:behavior.tempt"].items,getFaunaDietItems("penguin"));
 assert.equal(c["minecraft:navigation.walk"],undefined);
 assert.equal(c["minecraft:movement.basic"],undefined);
});


test("aquatic wildlife temptation follows official fish and turtle food tags",()=>{
 for(const species of ["leopard_seal","pond_turtle"]){
  const entity=JSON.parse(readFileSync(join(folder,species+".json"),"utf8"))["minecraft:entity"];
  const tempt=entity.components?.["minecraft:behavior.tempt"];
  assert.ok(tempt,species+" must have food attraction");
  assert.equal(tempt.priority,3);
  assert.deepEqual(tempt.items,getFaunaDietItems(species));
 }
});


test("penguins use the bird-specific social flock range",()=>{
 assert.ok(FAUNA_SOCIAL_SPECIES.includes("penguin"));
 assert.ok(FAUNA_FLOCK_SPECIES.includes("penguin"));
 assert.deepEqual(getFaunaSocialRange("penguin"),{minimumDistance:2,maximumDistance:8,impulseScale:0.018});
 assert.ok(gameplayRuntime.includes("runFaunaSocialCohesion(entity,profile,nearby)"));
});


test("crocodile retains its predator combat AI while gaining amphibious movement",()=>{
 const entity=JSON.parse(readFileSync(join(folder,"crocodile.json"),"utf8"))["minecraft:entity"];
 const c=entity.components;
 assert.deepEqual(c["minecraft:breathable"],{total_supply:15,suffocate_time:0,breathes_air:true,breathes_water:true});
 assert.deepEqual(c["minecraft:movement.amphibious"],{max_turn:30});
 assert.equal(c["minecraft:navigation.generic"].can_walk,true);
 assert.equal(c["minecraft:navigation.generic"].can_swim,true);
 assert.ok(c["minecraft:behavior.move_to_water"]);
 assert.ok(c["minecraft:behavior.move_to_land"]);
 assert.ok(c["minecraft:behavior.nearest_attackable_target"],"crocodile prey targeting must remain");
 assert.ok(c["minecraft:behavior.melee_attack"],"crocodile melee behavior must remain");
 assert.equal(c["minecraft:navigation.walk"],undefined);
 assert.equal(c["minecraft:movement.basic"],undefined);
});


test("orca is registered as an aquatic predator with marine prey targeting",()=>{
 const orca=entities.find(entry=>entry.name==="orca.json");
 assert.ok(orca,"orca entity definition must exist");
 assert.ok(familyOf(orca).includes("tfc_predator"));
 const components=orca.entity.components;
 const targets=components["minecraft:behavior.nearest_attackable_target"]?.entity_types??[];
 for(const family of ["fish","squid","dolphin"]){
  assert.ok(targets.some(entry=>entry.filters?.value===family),`orca must target ${family}`);
 }
 assert.ok(components["minecraft:behavior.melee_attack"],"orca needs pursuit/attack behavior");
 assert.ok(getFaunaPrey("orca").includes("dolphin"));
});


test("orca breathes air and swims to the surface before its breath supply runs out",()=>{
 const orca=entities.find(entry=>entry.name==="orca.json");
 assert.ok(orca);
 assert.equal(JSON.parse(readFileSync(join(folder,"orca.json"),"utf8")).format_version,"1.21.20");
 const components=orca.entity.components;
 assert.equal(components["minecraft:breathable"]?.breathes_air,true);
 assert.equal(components["minecraft:breathable"]?.breathes_water,false);
 assert.equal(components["minecraft:behavior.swim_up_for_breath"]?.priority,1);
});

test("predation commits the hunter's hunger cost before applying damage and rolls back failed strikes",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 const start=runtime.indexOf("function runFaunaPredatorPreyInteraction(");
 const end=runtime.indexOf("\nfunction animalTick",start);
 const section=runtime.slice(start,end);
 assert.ok(section.indexOf("if(!saveAnimal(entity,predationState))")<section.indexOf("target.applyDamage(3)"));
 assert.match(section,/const damageApplied=target\.applyDamage\(3\);[\s\S]*?if\(damageApplied!==true\)/);
 assert.ok(section.indexOf("if(damageApplied!==true)")<section.indexOf('entity.setDynamicProperty("tfc:ecology_action_at",now)'),"a rejected hit must not consume the ecology cooldown");
 assert.match(section,/if\(damageApplied!==true\)[\s\S]*?saveAnimal\(entity,previousState\)[\s\S]*?state=previousState;[\s\S]*?continue;/);
 assert.match(section,/catch\(error\)[\s\S]*?saveAnimal\(entity,previousState\)/);
});


test("salmon has its own dedicated geometry instead of reusing rainbow trout",()=>{
 const geometry=JSON.parse(readFileSync(join(root,"packs/resource_pack/models/entity/fauna-archetypes.geo.json"),"utf8"))["minecraft:geometry"];
 const salmon=geometry.find(entry=>entry.description.identifier==="geometry.tfc.fauna.salmon");
 const trout=geometry.find(entry=>entry.description.identifier==="geometry.tfc.fauna.rainbow_trout");
 assert.ok(salmon,"salmon geometry must be registered");
 assert.ok(trout,"rainbow trout geometry must remain registered");
 assert.notDeepEqual(salmon,trout,"salmon must not reuse the rainbow trout geometry");
 const client=JSON.parse(readFileSync(join(root,"packs/resource_pack/entity/salmon.entity.json"),"utf8"));
 assert.equal(client["minecraft:client_entity"].description.geometry.default,"geometry.tfc.fauna.salmon");
 assert.equal(salmon.bones.find(bone=>bone.name==="body").cubes[0].size[2],9);
});

test("dropped-food runtime checks official diet membership without allocating copied diet arrays",()=>{
 const start=gameplayRuntime.indexOf("function consumeDroppedAnimalFood(entity,profile,state){");
 const end=gameplayRuntime.indexOf("\nfunction ",start+10);
 assert.ok(start>=0&&end>start,"dropped food handler must exist");
 const handler=gameplayRuntime.slice(start,end);
 assert.match(handler,/hasFaunaDiet\(profile\.speciesId\)/);
 assert.match(handler,/hasFaunaDietItem\(profile\.speciesId,stack\.typeId\)/);
 assert.doesNotMatch(handler,/getFaunaDietItems\(/);
 assert.equal(hasFaunaDiet("cow"),true);
 assert.equal(hasFaunaDiet("unlisted_species"),false);
});

test("unknown and prototype-key fauna do not resolve ground-forage profiles",()=>{
 for(const species of ["unknown_species","toString","constructor","__proto__"]){
  assert.equal(getFaunaGroundForageProfile(species),null,species);
 }
 assert.ok(getFaunaGroundForageProfile("chicken"));
});


test("TFC prey and livestock broadcast a bounded flee response to same-species herd members when hurt",()=>{
 const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
 assert.match(runtime,/world\.afterEvents\.entityHurt\.subscribe\(handleFaunaHurtResponse\)/);
 const start=runtime.indexOf("function handleFaunaHurtResponse(event){");
 const end=runtime.indexOf("\nworld.afterEvents.entityHurt.subscribe",start);
 assert.ok(start>=0&&end>start,"hurt response handler must exist");
 const handler=runtime.slice(start,end);
 assert.match(handler,/event\?\.damageSource\?\.damagingEntity/);
 assert.match(handler,/shouldFaunaFleeWhenHurt\(species\)/);
 assert.match(handler,/getEntities\(\{location:entity\.location,maxDistance:20\}\)/);
 assert.match(handler,/candidate\.typeId!==entity\.typeId/);
 assert.match(handler,/getFaunaEscapeImpulse\(candidate,attacker,0\.85,0\.12\)/);
 assert.match(handler,/tfc:hurt_flee_at/);
});
