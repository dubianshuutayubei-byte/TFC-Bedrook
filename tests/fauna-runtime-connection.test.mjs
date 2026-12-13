import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
test("TFC mammal livestock uses shared breeding while hybrid mules remain non-breeding",()=>{
 for(const id of ["minecraft:cow","minecraft:sheep","minecraft:pig","minecraft:goat","minecraft:horse","minecraft:donkey","minecraft:rabbit"]){
  const entry=runtime.split("\n").find(line=>line.includes('"'+id+'":{'))??"";
  assert.match(entry,/customBreeding:true/);
 }
 const mule=runtime.split("\n").find(line=>line.includes('"minecraft:mule":{'))??"";
 assert.match(mule,/customBreeding:false/);
 const chicken=runtime.split("\n").find(line=>line.includes('"tfc:chicken":{'))??"";
 assert.match(chicken,/customBreeding:false/);
 assert.match(runtime,/if\(!profile\.feedItems\.includes\(held\.typeId\)\)return;/);
 assert.match(runtime,/if\(profile\.customBreeding&&state\.sex==="female"/);
});
test("custom deer retains its own pregnancy and birth cycle",()=>{
 assert.match(runtime,/"tfc:deer":\{[^}]*customBreeding:true/);
 assert.match(runtime,/advancePregnancy\(state,elapsedAgeDays,profile\.gestationDays\)/);
});

test("TFC livestock diets do not treat spoiled food as an official animal feed",()=>{
 for(const id of ["minecraft:cow","minecraft:goat","minecraft:pig","minecraft:rabbit","tfc:chicken","tfc:quail","minecraft:sheep","minecraft:horse","minecraft:donkey","minecraft:mule","tfc:duck","tfc:alpaca","tfc:musk_ox","tfc:yak"]){
  const entry=runtime.split("\n").find(line=>line.includes('"'+id+'":{'))??"";
  assert.ok(entry, id+" runtime profile missing");
  assert.doesNotMatch(entry,/tfc:spoiled_food/);
 }
});

test("custom pregnancy uses shared TFC birth and juvenile events for vanilla and custom livestock",()=>{
 assert.match(runtime,/if\(profile\.customBreeding&&state\.pregnancyDays>0\)/);
 assert.match(runtime,/if\(profile\.customBreeding&&state\.sex==="female"/);
 assert.match(runtime,/recordBreedingUse\(\{\.\.\.other,lastBreedAt:breedingTime\},breedingTime/);
 assert.match(runtime,/entity\.dimension\.spawnEntity\(offspringEntityType,birthLocation\)/);
 assert.match(runtime,/birthEvent=offspringEntityType\.startsWith\("tfc:"\)\?"tfc:spawn_baby":"minecraft:entity_born"/);
 assert.match(runtime,/growthEvent=entity\.typeId\.startsWith\("tfc:"\)\?"tfc:grow_up":"minecraft:ageable_grow_up"/);
 assert.match(runtime,/getOffspringCount\(profile\)/);
});
test("animal needs and age update on the periodic loaded-entity tick",()=>{
 assert.match(runtime,/advanceAnimalNeeds\(state,elapsedAgeDays,/);
 assert.match(runtime,/system\.runInterval\(\(\)=>\{const seen=new Set\(\);for\(const player of world\.getAllPlayers\(\)\)/);
 assert.match(runtime,/\},1200\)/);
});

test("native Bedrock fauna adapters cover domestic, wild, aquatic and amphibian species",()=>{
 for(const [entity,species,kind] of [
  ["minecraft:pig","pig","terrestrial"],["minecraft:goat","goat","terrestrial"],
  ["minecraft:horse","horse","terrestrial"],["minecraft:donkey","donkey","terrestrial"],
  ["minecraft:mule","mule","terrestrial"],["minecraft:rabbit","rabbit","terrestrial"],
  ["minecraft:wolf","wolf","terrestrial"],["minecraft:fox","fox","terrestrial"],
  ["minecraft:polar_bear","polar_bear","terrestrial"],["minecraft:panda","panda","terrestrial"],
  ["minecraft:ocelot","ocelot","terrestrial"],["minecraft:dolphin","dolphin","aquatic"],
  ["minecraft:cod","cod","aquatic"],["minecraft:salmon","salmon","aquatic"],
  ["minecraft:tropicalfish","tropical_fish","aquatic"],["minecraft:pufferfish","pufferfish","aquatic"],
  ["minecraft:turtle","turtle","aquatic"],["minecraft:frog","frog","amphibian"],
  ["minecraft:squid","squid","aquatic"]
 ]){
  assert.match(runtime,new RegExp('"'+entity.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+'":\\{speciesId:"'+species+'",displayName:'));
  assert.match(runtime,new RegExp('"'+entity.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+'":\\{[^}]*kind:"'+kind+'"'));
 }
});
test("animal state stores TFC species identifiers rather than Minecraft namespace identifiers",()=>{
 assert.match(runtime,/species:profile\?\.speciesId\?\?base\.species\?\?entity\.typeId/);
});
test("all supported animal entity types are included in the periodic state update and interaction handlers",()=>{
 assert.match(runtime,/player\.dimension\.getEntities\(\{location:player\.location,maxDistance:96,families:\["animal"\]\}\)/);
 assert.match(runtime,/player\.dimension\.getEntities\(\{location:player\.location,maxDistance:96,families:\["fish"\]\}\)/);
 assert.match(runtime,/for\(const type of \["minecraft:dolphin","minecraft:turtle","minecraft:frog","minecraft:squid"\]\)/);
 assert.match(runtime,/if\(ANIMAL_PROFILES\[event\.target\?\.typeId\]\)animalInteract/);
});

test("animal runtime applies species-specific needs and natural dropped-food pickup",()=>{
 assert.match(runtime,/hungerPerDay:profile\.hungerPerDay\?\?8/);
 assert.match(runtime,/thirstPerDay:profile\.thirstPerDay\?\?\(profile\.kind==="aquatic"\?0:12\)/);
 assert.match(runtime,/function consumeDroppedAnimalFood\(entity,profile,state\)/);
 assert.match(runtime,/getEntities\(\{type:"minecraft:item",location:entity\.location,maxDistance:1\.5\}\)/);
 assert.match(runtime,/grazeAnimal\(state,\{hungerReduction:35,thirstReduction:3,currentTime:currentAnimalDay\(\)\}\)/);
});
test("aquatic species do not lose health from terrestrial hunger and thirst simulation",()=>{
 for(const id of ["cod","salmon","tropicalfish","pufferfish","squid"]){
  const entry=runtime.match(new RegExp('"minecraft:'+id+'":\\{[^}]*\\}'))?.[0]??"";
  assert.match(entry,id==="leopard_seal"?/hungerPerDay:8/:/hungerPerDay:0/);
  assert.match(entry,/thirstPerDay:0/);
 }
});

test("dropped-food pickup is actually invoked by the periodic animal tick",()=>{
 const start=runtime.indexOf("function animalTick");
 const end=runtime.indexOf("function animalInteract",start);
 const tick=runtime.slice(start,end);
 assert.match(tick,/state=consumeDroppedAnimalFood\(entity,profile,state\)/);
});

test("players can restore terrestrial animal thirst with a water vessel",()=>{
 assert.match(runtime,/if\(held\.typeId==="tfc:water_vessel"\)/);
 assert.match(runtime,/profile\.kind==="aquatic"/);
 assert.match(runtime,/const wateredState=waterAnimal\(state,40\)/);
  const start=runtime.indexOf('if(held.typeId==="tfc:water_vessel")');
 const end=runtime.indexOf("if(!profile.feedItems.includes",start);
 const code=runtime.slice(start,end);
 assert.ok(code.indexOf('give(player,"tfc:fired_vessel",1)')<code.indexOf('take(player,"tfc:water_vessel",1)'));
 assert.match(code,/if\(!saveAnimal\(entity,wateredState\)\)/);
 assert.match(code,/give\(player,"tfc:water_vessel",1\)/);
});

test("animal age initialization reads the Bedrock baby component and uses verified maturity only",()=>{
 assert.match(runtime,/entity\.hasComponent\("minecraft:is_baby"\)/);
 assert.match(runtime,/initializeAnimalLifeStage\(\{\.\.\.base,species:profile\?\.speciesId/);
 assert.match(runtime,/adultAgeDays:profile\?\.adultAgeDays\?\?null/);
});

test("animal status UI only advertises manual feeding for species with configured food items",()=>{
 assert.match(runtime,/const feedHint=profile\.feedItems\.length\?/);
 assert.match(runtime,/給餌可能: .*profile\.feedItems\.map/);
 assert.match(runtime,/この種への手動給餌は未対応です/);
});

test("TFC dairy production supports adult female goats as well as cows",()=>{
 assert.match(runtime,/"minecraft:goat":\{[^}]*dairy:true/);
 assert.match(runtime,/if\(profile\.dairy&&held\.typeId==="minecraft:glass_bottle"\)/);
 assert.match(runtime,/entity\.hasComponent\("minecraft:is_baby"\)\|\|\(profile\.adultAgeDays!=null&&state\.ageDays<profile\.adultAgeDays\)/);
 assert.match(runtime,/const products=profile\.dairy/);
});

test("animals do not consume dropped feed when they are not hungry",()=>{
 const start=runtime.indexOf("function consumeDroppedAnimalFood");
 const end=runtime.indexOf("function animalTick",start);
 const pickup=runtime.slice(start,end);
 assert.match(pickup,/if\(\(!hasOfficialDiet&&fallbackItems\.length===0\)\|\|state\.hunger<25\)return state/);
});

test("shared dairy interaction messages are species-neutral for cows and goats",()=>{
 assert.match(runtime,/メスの乳畜だけです/);
 assert.match(runtime,/§a乳を採取しました/);
});

test("runtime uses centralized official TFC maturity and production limits for supported livestock",()=>{
 for(const [entity,key] of [
  ["minecraft:pig","pig"],["minecraft:horse","horse"],["minecraft:donkey","donkey"],
  ["minecraft:mule","mule"],["minecraft:rabbit","rabbit"],["minecraft:cow","cow"],
  ["minecraft:goat","goat"],["minecraft:sheep","sheep"],["tfc:chicken","chicken"]
 ]){
  const entry=runtime.match(new RegExp('"'+entity+'":\\{[^}]*\\}'))?.[0]??"";
  assert.ok(entry.includes("adultAgeDays:OFFICIAL_LIVESTOCK_LIFECYCLE."+key+".adultAgeDays"),entity+" maturity source");
  assert.ok(entry.includes("maxUses:OFFICIAL_LIVESTOCK_LIFECYCLE."+key+".maxUses"),entity+" uses source");
 }
 assert.match(runtime,/OFFICIAL_LIVESTOCK_LIFECYCLE\.rabbit\.adultAgeDays/);
});
test("dairy production applies TFC familiarity, cooldown and use limits",()=>{
 assert.match(runtime,/minimumFamiliarity=profile\.productFamiliarityMin\?\?0,cooldown=profile\.productCooldownDays\?\?1/);
 assert.match(runtime,/requiredFamiliarity:minimumFamiliarity,cooldownDays:cooldown/);
 assert.match(runtime,/maxUses:profile\.maxUses\?\?Infinity/);
 assert.match(runtime,/recordProduct\(state,currentDay,\{maxUses:profile\.maxUses\?\?Infinity,oldDayDelay:1\+Math\.floor\(Math\.random\(\)\*5\)\}\)/);
 assert.match(runtime,/profile\.dairy&&held\.typeId==="minecraft:glass_bottle"/);
});
test("animal status UI reports breeding and production uses for all configured livestock",()=>{
 assert.match(runtime,/const usesInfo=profile\.maxUses>0/);
 assert.match(runtime,/繁殖・産出使用回数:/);
 assert.match(runtime,/state\.uses.*profile\.maxUses/);
});

test("animal dropped-food pickup consumes one item and preserves the remainder of a stack",()=>{
 const start=runtime.indexOf("function consumeDroppedAnimalFood");
 const end=runtime.indexOf("function animalTick",start);
 const pickup=runtime.slice(start,end);
 assert.match(pickup,/if\(stack\.amount>1\)/);
 assert.match(pickup,/new ItemStack\(stack\.typeId,stack\.amount-1\)/);
 assert.match(pickup,/entity\.dimension\.spawnItem\(new ItemStack\(stack\.typeId,stack\.amount-1\),dropped\.location\)/);
 assert.match(pickup,/dropped\.kill\(\)/);
});

test("animal runtime applies daily familiarity decay and capped TFC feeding gains",()=>{
 assert.ok(runtime.includes("state=advanceAnimalFamiliarityDecay(state,currentDay,{decayLimit:30,decayPerDay:2});"));
 assert.match(runtime,/canFeedAnimal\(state,currentTime\)/);
 assert.match(runtime,/feedAnimal\(state,6,healPercent,\{currentDay,currentTime,adultFamiliarityCap:profile\.familiarityCap\?\?100\}\)/);
 for(const id of ["cow","goat","sheep","pig","horse","donkey","mule","rabbit"])assert.match(runtime,new RegExp('"minecraft:'+id+'":\\{[^}]*familiarityCap:35'));
 assert.match(runtime,/"tfc:chicken":\{[^}]*familiarityCap:35/);
});

test("custom births trigger juvenile state and persist remaining litter count",()=>{
 assert.match(runtime,/spawnEntity\(offspringEntityType,birthLocation\)/);
 assert.match(runtime,/baby\.triggerEvent\(birthEvent\)/);
 assert.doesNotMatch(runtime,/if\(!baby\.triggerEvent\(birthEvent\)\)/);
 assert.match(runtime,/createAnimalOffspringState\(state,offspringSpecies,offspringSex,currentDay\)/);
 assert.match(runtime,/createAnimalOffspringState\(\{familiarity:0\},egg\.species,"unknown",day\)/);
 assert.match(runtime,/started\.animal\.birthsTotal=started\.animal\.birthsRemaining/);
 assert.match(runtime,/Math\.max\(0,state\.birthsTotal\)-state\.birthsRemaining/);
 assert.doesNotMatch(runtime,/state\.birthsTotal\|\|getOffspringCount\(profile\)/);
 assert.match(runtime,/state\.birthsRemaining-=1/);
});

test("loaded animal lifecycle uses fractional world time for decay and old-age transition",()=>{
 assert.match(runtime,/const currentDay=currentAnimalDay\(\),lastAgeUpdateAt=state\.lastAgeUpdateAt>=0\?state\.lastAgeUpdateAt:currentDay,elapsedAgeDays=Math\.max\(0,currentDay-lastAgeUpdateAt\);\s*state\.lastAgeUpdateAt=currentDay;\s*state=advanceAnimalNeeds\(state,elapsedAgeDays/);
 assert.match(runtime,/currentDay>state\.oldDay/);
});

test("animal tick derives age and pregnancy progress from elapsed world-calendar days",()=>{
 assert.match(runtime,/lastAgeUpdateAt=state\.lastAgeUpdateAt>=0\?state\.lastAgeUpdateAt:currentDay,elapsedAgeDays=Math\.max\(0,currentDay-lastAgeUpdateAt\)/);
 assert.match(runtime,/ageElapsedDays:elapsedAgeDays/);
 assert.match(runtime,/advancePregnancy\(state,elapsedAgeDays,profile\.gestationDays\)/);
});

test("custom breeding uses TFC 24-hour feeding and fractional mating cooldown",()=>{
 assert.match(runtime,/const breedingDay=world\.getDay\(\),breedingTime=currentAnimalDay\(\)/);
 assert.match(runtime,/canBreed\(state,other,breedingProfile\)/);
 assert.match(runtime,/beginPregnancy\(state,other,breedingProfile\)/);
 assert.match(runtime,/recordBreedingUse\(\{\.\.\.other,lastBreedAt:breedingTime\},breedingTime,\{maxUses:partnerProfile\?\.maxUses\?\?Infinity,useCost:5,oldDayDelay:oldAgeDelay\}\)/);
});


test("official oviparous livestock production uses TFC hatch times, laying intervals and lifetime counts",()=>{
 for(const species of ["chicken","duck","quail"]){
  const start=runtime.indexOf('"tfc:'+species+'":');
  const end=runtime.indexOf("\n",start);
  const profile=runtime.slice(start,end<0?runtime.length:end);
  assert.ok(profile.includes("OFFICIAL_LIVESTOCK_LIFECYCLE."+species+".eggLayCooldownDays"),species+" laying interval must use the lifecycle table");
  assert.ok(profile.includes("OFFICIAL_LIVESTOCK_LIFECYCLE."+species+".maxUses"),species+" use limit must use the lifecycle table");
  assert.ok(profile.includes("OFFICIAL_LIVESTOCK_LIFECYCLE."+species+".hatchDays"),species+" incubation must use the lifecycle table");
  assert.match(profile,/["\']?productFamiliarityMin["\']?:15/,species+" egg production familiarity requirement");
 }
 assert.match(runtime,/lastFedAt=state\.lastFedAt>=0\?state\.lastFedAt:state\.lastFedDay/);
 assert.match(runtime,/currentTime-lastFedAt>1/);
});


test("custom TFC livestock alpaca, musk ox and yak use official reproduction and product profiles",()=>{
 assert.match(runtime,/"tfc:alpaca":\{[^}]*adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.alpaca\.adultAgeDays[^}]*gestationDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.alpaca\.gestationDays[^}]*childCount":OFFICIAL_LIVESTOCK_LIFECYCLE\.alpaca\.childCount[^}]*maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE\.alpaca\.maxUses[^}]*productCooldownDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.alpaca\.productCooldownDays[^}]*customBreeding":true[^}]*wooly":true/);
 assert.match(runtime,/"tfc:musk_ox":\{[^}]*adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.musk_ox\.adultAgeDays[^}]*gestationDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.musk_ox\.gestationDays[^}]*childCount":OFFICIAL_LIVESTOCK_LIFECYCLE\.musk_ox\.childCount[^}]*maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE\.musk_ox\.maxUses[^}]*productCooldownDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.musk_ox\.productCooldownDays[^}]*customBreeding":true[^}]*wooly":true/);
 assert.match(runtime,/"tfc:yak":\{[^}]*adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.yak\.adultAgeDays[^}]*gestationDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.yak\.gestationDays[^}]*childCount":OFFICIAL_LIVESTOCK_LIFECYCLE\.yak\.childCount[^}]*maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE\.yak\.maxUses[^}]*productCooldownDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.yak\.productCooldownDays[^}]*customBreeding":true[^}]*dairy":true/);
 assert.match(runtime,/const birthEvent=offspringEntityType\.startsWith\("tfc:"\)\?"tfc:spawn_baby":"minecraft:entity_born"/);
  assert.match(runtime,/baby\.triggerEvent\(birthEvent\)/);
});

test("horse and donkey crossbreeding persists mule entity and species through birth",()=>{
 assert.match(runtime,/isMulePair=\(state\.species==="horse"&&other\.species==="donkey"\)\|\|\(state\.species==="donkey"&&other\.species==="horse"\)/);
 assert.match(runtime,/compatibleSpeciesPairs:\[\["horse","donkey"\]\],offspringSpecies:"mule",offspringEntityType:"minecraft:mule"/);
 assert.match(runtime,/state\.pregnancyOffspringEntityType\?\?entity\.typeId/);
 assert.match(runtime,/state\.pregnancyOffspringSpecies\?\?profile\.speciesId/);
 assert.match(runtime,/offspringSpecies==="mule"\?"male"/);
});

test("all 13 fauna entity scaffolds missing from the prior runtime now receive safe state-tick profiles",()=>{
 const expected={
  arctic_char:"aquatic",burbot:"aquatic",muksun:"aquatic",northern_pike:"aquatic",pacu:"aquatic",peacock_bass:"aquatic",red_piranha:"aquatic",spotted_gudgeon:"aquatic",tilapia:"aquatic",
  armadillo:"terrestrial",bison:"terrestrial",leopard_seal:"aquatic",pond_turtle:"amphibian"
 };
 for(const [id,kind] of Object.entries(expected)){
  const entry=runtime.match(new RegExp('"tfc:'+id+'":\\{[^}]*\\}'))?.[0]??"";
  assert.ok(entry,"missing runtime profile: "+id);
  assert.match(entry,new RegExp('speciesId:"'+id+'"'));
  assert.match(entry,new RegExp('kind:"'+kind+'"'));
  assert.match(entry,/customBreeding:false/);
  assert.match(entry,id==="leopard_seal"?/hungerPerDay:8/:/hungerPerDay:0/);
  assert.match(entry,/thirstPerDay:0/);
  if(id==="leopard_seal") assert.match(entry,/feedItems:\["minecraft:cod","minecraft:salmon"\]/);
  else if(id==="pond_turtle") assert.match(entry,/feedItems:\["tfc:food\/dried_kelp","tfc:food\/dried_seaweed"\]/); else assert.match(entry,/feedItems:\[\]/);
 }
});

test("TFC leopard seal and pond turtle are amphibious and can breathe in both air and water",()=>{
 for(const id of ["leopard_seal","pond_turtle"]){
  const entity=JSON.parse(readFileSync(join(root,"packs/behavior_pack/entities",id+".json"),"utf8"))["minecraft:entity"];
  const breathable=entity.components["minecraft:breathable"];
  assert.equal(breathable.breathes_air,true,id+" must breathe air");
  assert.equal(breathable.breathes_water,true,id+" must breathe water");
 }
});

test("leopard seal hunger state enables its source-derived small-fish hunting behavior",()=>{const entry=runtime.match(/"tfc:leopard_seal":\{[^}]*\}/)?.[0]??"";assert.match(entry,/hungerPerDay:8/);assert.match(entry,/thirstPerDay:0/);assert.match(entry,/healthLossPerDay:0/);});


test("animal death is persisted before the Bedrock entity is removed and stops further ticking",()=>{
 const start=runtime.indexOf("function animalTick(entity)");
 const end=runtime.indexOf("function animalInteract",start);
 const tick=runtime.slice(start,end);
 const death=tick.indexOf("if(!state.isAlive)");
 assert.ok(death>=0,"animal tick must handle terminal life state");
 const save=tick.indexOf("saveAnimal(entity,state)",death);
 const remove=tick.indexOf("entity.remove()",death);
 const returnAt=tick.indexOf("return;",remove);
 const kill=tick.indexOf("entity.kill()",death);
 assert.ok(save>death&&kill>save&&returnAt>kill,"death state must be saved, Bedrock death pipeline invoked, and tick terminated in order");
 assert.ok(tick.slice(death,returnAt).includes("entity.remove()"),"entity removal remains a fallback if the death pipeline is unavailable");
 assert.ok(!tick.slice(death,returnAt).includes("tickArmadilloScuteProduction"),"dead animals must not produce after death");
 assert.match(tick,/advanceAnimalNeeds\(state,elapsedAgeDays/);
});

test("native dolphin turtle frog and squid are included in both lifecycle and shared ecology scans",()=>{
 for(const id of ["minecraft:dolphin","minecraft:turtle","minecraft:frog","minecraft:squid"]){
  assert.ok(runtime.includes('"'+id+'":{speciesId:'),id+" profile must exist");
  assert.ok(runtime.includes('"'+id+'"'),id+" must be explicitly queried");
 }
 assert.ok(runtime.includes('families:["fish"]'),"native fish family snapshot must remain");
});

test("TFC livestock breeding use is charged to the male partner only",()=>{
 const start=runtime.indexOf("if(profile.customBreeding&&state.sex===\"female\"");
 const end=runtime.indexOf("\n  }",start);
 const section=runtime.slice(start,end);
 assert.doesNotMatch(section,/recordBreedingUse\(started\.animal/);
 assert.match(section,/updatedPartner=recordBreedingUse\(\{\.\.\.other,lastBreedAt:breedingTime\},breedingTime/);
});

test("milk and wool cooldowns depend on prior product history, not total livestock uses",()=>{
 assert.equal((runtime.match(/if\(state\.hasProduced&&remaining>0\)/g)??[]).length,2);
 assert.doesNotMatch(runtime,/if\(state\.uses>0&&remaining>0\)/);
});

test("unreadable animal state is deferred instead of resetting lifecycle data",()=>{
 assert.match(runtime,/if\(raw!==undefined&&raw!==null&&raw!==""\)\{if\(typeof raw!=="string"\)return null;base=JSON\.parse\(raw\);if\(!base\|\|typeof base!=="object"\|\|Array\.isArray\(base\)\)return null;\}/);
 assert.match(runtime,/animal state read deferred:[\s\S]*?return null;/);
 const start=runtime.indexOf("function animalTick(entity)");
 const end=runtime.indexOf("function animalInteract",start);
 const tick=runtime.slice(start,end);
 assert.match(tick,/let state=animalState\(entity\);if\(!state\)return;/);
 assert.ok(tick.indexOf("if(!state)return;")<tick.indexOf("advanceAnimalNeeds"),"invalid saves must not advance needs or overwrite state");
 assert.match(runtime,/function saveAnimal\(entity,state\)\{try\{entity\.setDynamicProperty\("tfc:animal_state",JSON\.stringify\(state\)\);return true;\}catch\(error\)\{[\s\S]*?return false;\}\}/);
 assert.match(tick,/if\(!state\.isAlive\)\{if\(!saveAnimal\(entity,state\)\)return;try\{entity\.kill\(\);\}/);
 assert.match(runtime,/if\(!state\)\{player\.sendMessage\("§e動物データを読み込めないため、状態を保護しています。"\);return;\}/);
});

test("dropped animal food is persisted before the item entity is consumed",()=>{
 const start=runtime.indexOf("function consumeDroppedAnimalFood");
 const end=runtime.indexOf("function findNearbyNestBox",start);
 const pickup=runtime.slice(start,end);
 const save=pickup.indexOf("saveAnimal(entity,fedState)");
 const kill=pickup.indexOf("dropped.kill()");
 assert.ok(save>=0&&kill>save,"animal feeding state must be saved before dropped food is removed");
 assert.match(pickup,/if\(!saveAnimal\(entity,fedState\)\)\{try\{remainder\?\.remove\(\);\}catch\{\}return state;\}/);
});

test("manual animal feeding refunds the item when lifecycle state persistence fails",()=>{
 const start=runtime.indexOf("async function animalInteract");
 const end=runtime.indexOf("function runFaunaSocialCohesion",start);
 const interaction=runtime.slice(start,end);
 const save=interaction.indexOf("saveAnimal(entity,fedState)");
 const refund=interaction.indexOf("give(player,held.typeId,1)",save);
 assert.ok(save>=0&&refund>save,"failed state persistence must refund the consumed feed item");
 assert.match(interaction,/if\(!saveAnimal\(entity,fedState\)\)\{const refunded=give\(player,held\.typeId,1\);if\(!refunded\)console\.warn\("\[TFC-Bedrook\] manual animal feed refund failed:/);
});

test("milk collection saves product cooldown before issuing the milk item",()=>{
 const start=runtime.indexOf("if(profile.dairy&&held.typeId");
 const end=runtime.indexOf('if(held.typeId==="tfc:water_vessel")',start);
 const milk=runtime.slice(start,end);
 assert.ok(milk.indexOf("saveAnimal(entity,productState)")<milk.indexOf('give(player,"tfc:milk_bottle",1)'));
 assert.match(milk,/setDynamicProperty\("tfc:milk_transaction",JSON\.stringify\(\{version:1,productState\}\)\)/);
 assert.match(milk,/if\(!saveAnimal\(entity,productState\)\)/);
 assert.ok(milk.indexOf("setDynamicProperty(\"tfc:milk_transaction\"")<milk.indexOf("saveAnimal(entity,productState)"));
});
test("wool collection journals its cooldown before issuing wool",()=>{
 const start=runtime.indexOf("function shearAnimal");
 const end=runtime.indexOf("async function animalInteract",start);
 const wool=runtime.slice(start,end);
 const journal=wool.indexOf('setDynamicProperty("tfc:wool_transaction",JSON.stringify({version:1,productState}))');
 const save=wool.indexOf("saveAnimal(entity,productState)");
 const delivery=wool.indexOf('give(player,"tfc:wool",amount)');
 assert.ok(journal>=0&&save>journal&&delivery>save,"wool journal and cooldown must persist before item delivery");
 assert.match(wool,/if\(!saveAnimal\(entity,productState\)\)\{try\{entity\.setDynamicProperty\("tfc:wool_transaction",""\);\}catch\{\}player\.sendMessage/);
});

test("manual watering refunds the filled vessel when animal state persistence fails",()=>{
 const start=runtime.indexOf('if(held.typeId==="tfc:water_vessel")');
 const end=runtime.indexOf("if(!profile.feedItems.includes",start);
 const watering=runtime.slice(start,end);
 assert.ok(watering.indexOf('give(player,"tfc:fired_vessel",1)')<watering.indexOf("saveAnimal(entity,wateredState)"));
 assert.match(watering,/if\(!saveAnimal\(entity,wateredState\)\)/);
 assert.match(watering,/const waterReturned=give\(player,"tfc:water_vessel",1\),vesselRemoved=take\(player,"tfc:fired_vessel",1\)/);
});

test("aquatic fauna without terrestrial needs skip local forage and water block scans",()=>{
 const start=runtime.indexOf("function animalTick(entity)");
 const end=runtime.indexOf("\nfunction ",start+20);
 const tick=runtime.slice(start,end);
 assert.match(tick,/const needsWater=state\.thirst>0,needsFood=state\.hunger>=25/);
 assert.match(tick,/const hasLocalFoodSource=grazeBlocks\.length>0\|\|Boolean\(groundForageProfile\)/);
 assert.match(tick,/if\(\(needsWater\|\|\(needsFood&&hasLocalFoodSource\)\)&&forageNow-lastForageScan>=200\)/);
 assert.match(tick,/if\(needsWater&&\(b\.typeId==="minecraft:water"\|\|b\.typeId==="minecraft:flowing_water"\)\)waterNearby=true/);
 assert.match(tick,/if\(needsFood&&grazeBlocks\.includes\(b\.typeId\)\)forageCandidates\.push\(b\)/);
});

test("passive animal hydration is persisted before the tick can finish",()=>{
 const start=runtime.indexOf("function animalTick(entity)");
 const end=runtime.indexOf("\nfunction ",start+20);
 const tick=runtime.slice(start,end);
 assert.match(tick,/if\(waterNearby&&state\.thirst>0\)\{const wateredState=waterAnimal\(state,1\.5\);if\(saveAnimal\(entity,wateredState\)\)state=wateredState/);
});
test("grass grazing persists the feeding benefit before changing the forage block",()=>{
 const start=runtime.indexOf("function animalTick(entity)");
 const end=runtime.indexOf("\nfunction ",start+20);
 const tick=runtime.slice(start,end);
 const save=tick.indexOf("if(saveAnimal(entity,fedState))");
 const mutate=tick.indexOf('forage.setType("minecraft:dirt")');
 assert.ok(save>=0&&mutate>save);
 assert.match(tick,/if\(!saveAnimal\(entity,previousState\)\)console\.warn\("\[TFC-Bedrook\] forage rollback failed/);
});
test("ground forage persists nutrition before advancing its cooldown",()=>{
 const start=runtime.indexOf("function animalTick(entity)");
 const end=runtime.indexOf("\nfunction ",start+20);
 const tick=runtime.slice(start,end);
 const save=tick.indexOf("if(saveAnimal(entity,groundFedState))");
 const cooldown=tick.indexOf('entity.setDynamicProperty("tfc:ground_forage_at",forageNow)');
 assert.ok(save>=0&&cooldown>save);
});


test("breeding recovery queries only the recorded partner entity type",()=>{
 assert.match(runtime,/partnerTypeId:String\(male\.typeId\)/);
 assert.match(runtime,/getEntities\(\{type:journal\.partnerTypeId\}\)\.find\(candidate=>candidate\.id===journal\.partnerId\)/);
 assert.doesNotMatch(runtime,/entity\.dimension\.getEntities\(\)\.find\(candidate=>candidate\.id===journal\.partnerId\)/);
});

test("failed dropped-item removal rolls back animal feeding and remainder spawn",()=>{
 const start=runtime.indexOf("function consumeDroppedAnimalFood");
 const end=runtime.indexOf("function findNearbyNestBox",start);
 const section=runtime.slice(start,end);
 assert.match(section,/dropped\.kill\(\)/);
 assert.match(section,/if\(!saveAnimal\(entity,state\)\)/);
 assert.match(section,/remainder\?\.remove\(\)/);
 assert.match(section,/feeding benefit rolled back/);
});

test("food container tracking never evicts older records at the 128-entry cap",()=>{
 const start=runtime.indexOf("function trackFoodContainer");
 const end=runtime.indexOf("function tickTrackedFoodContainers",start);
 const section=runtime.slice(start,end);
 assert.match(section,/trackedFoodContainers\.size>=128/);
 assert.doesNotMatch(section,/while\(trackedFoodContainers\.size>128\)/);
 assert.match(section,/existing records preserved/);
});

test("egg identifiers encode the full entity ID without lossy sanitization",()=>{
 assert.match(runtime,/const eggId="hen-"\+encodeURIComponent\(String\(entity\.id\)\)\+"-"\+String\(state\.lastEggAt\)/);
});


test("fauna ecology uses one entity deduplication set across all players",()=>{
 const start=runtime.indexOf("function tickNearbyFaunaEcology()");
 const end=runtime.indexOf("export function initializeGameplay",start);
 const section=runtime.slice(start,end);
 assert.match(section,/function tickNearbyFaunaEcology\(\)\{\s*const seen=new Set\(\);\s*for\(const player of world\.getAllPlayers\(\)\)/);
 assert.doesNotMatch(section,/for\(const player of world\.getAllPlayers\(\)\)\{\s*const seen=new Set\(\)/);
});

test("tracked food containers are processed in bounded rotating batches",()=>{
 const start=runtime.indexOf("function tickTrackedFoodContainers(nowTick)");
 const end=runtime.indexOf("function tickFoodFreshness",start);
 const section=runtime.slice(start,end);
 assert.match(section,/const entries=\[\.\.\.trackedFoodContainers\.entries\(\)\]/);
 assert.match(section,/workCount=Math\.min\(16,entries\.length\)/);
 assert.match(section,/trackedFoodContainerCursor=\(start\+workCount\)%Math\.max\(1,trackedFoodContainers\.size\)/);
});

test("food freshness isolates per-slot failures so later inventory slots still update",()=>{
 const start=runtime.indexOf("function tickFoodContainerFreshness");
 const end=runtime.indexOf("function saveTrackedFoodContainers",start);
 const section=runtime.slice(start,end);
 assert.match(section,/for\(let slot=0;slot<container\.size;slot\+\+\)\{\s*try\{/);
 assert.match(section,/food stack freshness update deferred for slot/);
});

test("manual animal feed refund failures are checked and reported",()=>{
 assert.match(runtime,/if\(!saveAnimal\(entity,fedState\)\)\{const refunded=give\(player,held\.typeId,1\);if\(!refunded\)console\.warn\("\[TFC-Bedrook\] manual animal feed refund failed:/);
 assert.match(runtime,/refunded\?"§e動物データを保存できなかったため、餌を返しました。":"§c動物データの保存に失敗し、餌の返却も完了できませんでした。/);
});

test("birth retry reconstructs only absent offspring state and preserves corrupt state",()=>{
 assert.match(runtime,/let restoredBabyState=animalState\(baby\)/);
 assert.match(runtime,/rawBabyState!==undefined&&rawBabyState!==null&&rawBabyState!==""\)throw new Error\("offspring state is corrupt; delivery deferred without overwrite"\)/);
 assert.match(runtime,/restoredBabyState=createAnimalOffspringState\(state,offspringSpecies,recoveredSex,currentDay\)/);
});


test("every TFC item in animal feed profiles resolves to a registered behavior-pack item",()=>{
 const profileStart=runtime.indexOf("const ANIMAL_PROFILES={");
 const profileEnd=runtime.indexOf("\n};",profileStart);
 assert.ok(profileStart>=0&&profileEnd>profileStart,"animal profile table must exist");
 const profiles=runtime.slice(profileStart,profileEnd);
 const identifiers=[...profiles.matchAll(/feedItems:\[([^\]]*)\]/g)].flatMap(match=>[...match[1].matchAll(/"(tfc:[^"]+)"/g)].map(value=>value[1]));
 const unique=[...new Set(identifiers)];
 const missing=unique.filter(id=>!existsSync(join(root,"packs/behavior_pack/items",id.slice(4)+".json")));
 assert.deepEqual(missing,[],"unregistered TFC feed items: "+missing.join(", "));
});
