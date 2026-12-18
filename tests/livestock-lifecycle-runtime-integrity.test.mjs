import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { OFFICIAL_LIVESTOCK_LIFECYCLE } from "../packs/behavior_pack/scripts/core/official-livestock-lifecycle.mjs";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const lifecycle=JSON.parse(readFileSync(join(root,"packs/behavior_pack/data/official-animal-lifecycle.json"),"utf8"));
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

function runtimeProfile(speciesId){
 return runtime.split("\n").find(line=>new RegExp('(?:"speciesId"|speciesId):"' + speciesId + '"').test(line))??"";
}

test("official lifecycle source and runtime adapter cover every configured livestock species",()=>{
 const sourceIds=new Set(lifecycle.species.map(species=>species.id));
 assert.equal(sourceIds.size,lifecycle.species.length,"duplicate official lifecycle species");
 assert.deepEqual([...sourceIds].sort(),Object.keys(OFFICIAL_LIVESTOCK_LIFECYCLE).sort(),"adapter species inventory must match official lifecycle source");
 for(const species of lifecycle.species){
  const adapter=OFFICIAL_LIVESTOCK_LIFECYCLE[species.id];
  assert.ok(adapter,species.id+" adapter missing");
  assert.equal(adapter.adultAgeDays,species.adulthoodDays,species.id+" adulthood");
  assert.equal(adapter.maxUses,species.maxUses,species.id+" max uses");
  const line=runtimeProfile(species.id);
  assert.ok(line,species.id+" runtime profile missing");
  assert.ok(line.includes("OFFICIAL_LIVESTOCK_LIFECYCLE."+species.id+".adultAgeDays"),species.id+" runtime maturity must use the official adapter");
  assert.ok(line.includes("OFFICIAL_LIVESTOCK_LIFECYCLE."+species.id+".maxUses"),species.id+" runtime use limit must use the official adapter");
  if(species.gestationDays!==undefined&&species.id!=="mule"&&species.id!=="cat"&&species.id!=="dog"){
   assert.equal(adapter.gestationDays,species.gestationDays,species.id+" gestation adapter");
   assert.ok(line.includes("OFFICIAL_LIVESTOCK_LIFECYCLE."+species.id+".gestationDays"),species.id+" runtime gestation must use the official adapter");
  }
 }
});

test("official milk and wool cooldowns are wired to their matching runtime production paths",()=>{
 for(const species of lifecycle.species.filter(value=>value.product?.kind==="milk"||value.product?.kind==="wool")){
  const line=runtimeProfile(species.id);
  assert.ok(line,species.id+" runtime profile missing");
  assert.ok(line.includes("OFFICIAL_LIVESTOCK_LIFECYCLE."+species.id+".productCooldownDays"),species.id+" cooldown adapter");
  assert.match(line,species.product.kind==="milk"?/"?dairy"?/:/"?wooly"?/);
  assert.match(line,/"?productFamiliarityMin"?:15/,species.id+" familiarity threshold");
 }
});

test("official egg species share source-backed laying cooldown and hatch duration",()=>{
 for(const species of lifecycle.species.filter(value=>value.product?.kind==="egg")){
  const line=runtimeProfile(species.id);
  assert.ok(line,species.id+" runtime profile missing");
  assert.ok(line.includes("OFFICIAL_LIVESTOCK_LIFECYCLE."+species.id+".eggLayCooldownDays"),species.id+" laying cooldown adapter");
  assert.ok(line.includes("OFFICIAL_LIVESTOCK_LIFECYCLE."+species.id+".hatchDays"),species.id+" hatch duration adapter");
  assert.match(line,/"?productFamiliarityMin"?:15/,species.id+" familiarity threshold");
 }
});


test("all runtime-supported livestock offspring counts match the official lifecycle source",()=>{
 const supported=lifecycle.species.filter(species=>runtimeProfile(species.id));
 assert.ok(supported.length>=10,"expected broad livestock runtime coverage");
 for(const species of supported){
  const id=species.id;
  const officialCount=species.childCountDefault??species.childCount;
  if(officialCount===undefined)continue;
  assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE[id].childCount,officialCount,id+" adapter child count");
  const line=runtimeProfile(id);
  if(id==="mule"){
   assert.ok(line.includes("customBreeding:false"),"mules remain non-breedable hybrids");
   assert.ok(line.includes('fixedSex:"male"'),"mule offspring remain male");
   continue;
  }
  assert.ok(line.includes("OFFICIAL_LIVESTOCK_LIFECYCLE."+id+".childCount"),id+" runtime child count must use official adapter");
 }
 const pig=lifecycle.species.find(value=>value.id==="pig");
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.pig.childCountMin,pig.childCountMin,"pig minimum litter size");
 assert.equal(OFFICIAL_LIVESTOCK_LIFECYCLE.pig.childCountMax,pig.childCountMax,"pig maximum litter size");
 assert.ok(runtimeProfile("pig").includes("OFFICIAL_LIVESTOCK_LIFECYCLE.pig.childCountMin"),"pig runtime minimum litter size");
 assert.ok(runtimeProfile("pig").includes("OFFICIAL_LIVESTOCK_LIFECYCLE.pig.childCountMax"),"pig runtime maximum litter size");
});


test("Bactrian camel wool production is source-confirmed and wired to the wooly runtime",()=>{
 const camel=lifecycle.species.find(value=>value.id==="bactrian_camel");
 assert.equal(camel.product.kind,"wool");
 assert.equal(camel.product.cooldownTicks,168000);
 assert.equal(camel.product.cooldownDays,7);
 assert.equal(camel.product.minimumFamiliarity,0.15);
 assert.equal(camel.product.yieldMin,1);
 assert.equal(camel.product.yieldMax,2);
 assert.equal(camel.product.doubleYieldFamiliarity,0.99);
 const line=runtimeProfile("bactrian_camel");
 assert.ok(line.includes('"wooly":true')||line.includes("wooly:true"),"Bactrian camel must use the wool shearing runtime");
 assert.ok(line.includes("OFFICIAL_LIVESTOCK_LIFECYCLE.bactrian_camel.productCooldownDays"));
 assert.match(runtime,/const amount=state\.familiarity>99\?2:1/,"runtime's 0-100 familiarity scale must map the official >0.99 threshold");
});

test("livestock birth retries use stable offspring tokens before decrementing the litter counter",()=>{
 const from=runtime.indexOf("if(profile.customBreeding&&state.pregnancyDays>0){");
 const to=runtime.indexOf('if(state.lifeStage==="juvenile"',from);
 const birth=runtime.slice(from,to);
 assert.match(birth,/const birthToken=String\(entity\.id\)\+":"\+String\(state\.lastBreedAt\)\+":"\+String\(offset\)/);
 assert.match(birth,/getDynamicProperty\("tfc:birth_token"\)/);
 assert.match(birth,/setDynamicProperty\("tfc:birth_token",birthToken\)/);
 assert.ok(birth.indexOf("state.birthsRemaining-=1")>birth.indexOf('setDynamicProperty("tfc:birth_token",birthToken)'));
 assert.match(birth,/birth duplicate check unavailable; delivery deferred/);
});

test("existing token-matched offspring has its animal state repaired before parent litter decrement",()=>{
 const from=runtime.indexOf("const birthToken=String(entity.id)");
 const to=runtime.indexOf("state.birthsRemaining-=1",from);
 const section=runtime.slice(from,to);
 assert.match(section,/let restoredBabyState=animalState\(baby\)/);
 assert.match(section,/rawBabyState!==undefined&&rawBabyState!==null&&rawBabyState!==""\)throw new Error\("offspring state is corrupt; delivery deferred without overwrite"\)/);
 assert.match(section,/restoredBabyState=createAnimalOffspringState\(state,offspringSpecies,recoveredSex,currentDay\)/);
 assert.ok(section.indexOf("saveAnimal(baby,restoredBabyState)")>section.indexOf("if(!baby)"));
 assert.match(section,/if\(!saveAnimal\(baby,createAnimalOffspringState\(state,offspringSpecies,offspringSex,currentDay\)\)\)\{try\{baby\.remove\(\);\}/);
 assert.match(section,/if\(!saveAnimal\(baby,restoredBabyState\)\)throw new Error/);
});

test("livestock breeding commits both parent states through a recoverable journal",()=>{
 const start=runtime.indexOf("if(profile.customBreeding&&state.sex===\"female\"&&state.ageDays>=profile.adultAgeDays");
 const end=runtime.indexOf("\n saveAnimal(entity,state);",start);
 const breeding=runtime.slice(start,end);
 assert.match(breeding,/commitBreedingTransaction\(entity,partner,started\.animal,updatedPartner\)/);
 assert.match(runtime,/function commitBreedingTransaction\(female,male,femaleState,maleState\)/);
 assert.match(runtime,/function recoverPendingBreedingTransaction\(entity\)/);
 assert.match(breeding,/state=started\.animal/);
});

test("maturity only commits adult life stage after Bedrock clears the baby component",()=>{
 assert.match(runtime,/entity\.triggerEvent\(growthEvent\);if\(!entity\.hasComponent\("minecraft:is_baby"\)\)state\.lifeStage="adult";else console\.warn/);
});
 
test("birth delivery requires juvenile events for both new and recovered offspring",()=>{
 const from=runtime.indexOf("const birthToken=String(entity.id)");
 const to=runtime.indexOf("state.birthsRemaining-=1",from);
 const section=runtime.slice(from,to);
 assert.match(section,/try\{baby\.triggerEvent\(birthEvent\);\}catch\(error\)\{try\{baby\.remove\(\);\}catch\{\}throw new Error\("offspring juvenile event failed; delivery deferred:/);
 assert.match(section,/\}else\{\s*\/\/ A token-matched entity may have survived an interrupted spawn\/event\/state write\.[\s\S]*?try\{baby\.triggerEvent\(birthEvent\);\}catch\(error\)\{throw new Error\("existing offspring juvenile repair failed; delivery deferred:/);
});
 
test("legacy pregnancy recovery uses a deterministic single offspring instead of rerolling litter size",()=>{
 const from=runtime.indexOf("if(profile.customBreeding&&state.pregnancyDays>0){");
 const to=runtime.indexOf('if(state.lifeStage==="juvenile"',from);
 const birth=runtime.slice(from,to);
 assert.match(birth,/if\(state\.birthsRemaining===0\)\{state\.birthsRemaining=1;state\.birthsTotal=1;/);
 assert.doesNotMatch(birth,/birthsRemaining=getOffspringCount\(profile\)/);
 assert.doesNotMatch(birth,/birthsTotal\|\|getOffspringCount\(profile\)/);
});

test("birth delivery defers when parent birth counters cannot be persisted",()=>{
 const start=runtime.indexOf("if(profile.customBreeding&&state.pregnancyDays>0)");
 const end=runtime.indexOf("if(state.lifeStage===\"juvenile\"",start);
 const birth=runtime.slice(start,end);
 assert.match(birth,/if\(!saveAnimal\(entity,state\)\)\{console\.warn\(.*legacy birth count recovery deferred/s);
 assert.match(birth,/state\.birthsRemaining-=1;\s*if\(!saveAnimal\(entity,state\)\)\{state\.birthsRemaining\+=1;.*break;/s);
});

test("token-matched hatchling with missing animal state is reconstructed before egg consumption",()=>{
 const from=runtime.indexOf("let priorHatch=null,duplicateCheckAvailable=false");
 const to=runtime.indexOf("state={...state,eggs:takeNestBoxEgg",from);
 const section=runtime.slice(from,to);
 assert.match(section,/const restoredState=animalState\(hatchling\)\?\?createAnimalOffspringState\(\{familiarity:0\},egg\.species,"unknown",day\)/);
 assert.match(section,/if\(!saveAnimal\(hatchling,restoredState\)\)throw new Error/);
 assert.ok(section.indexOf("saveAnimal(hatchling,restoredState)")>=0,"reused hatchling state must be saved before egg removal");
 const saveIndex=runtime.indexOf("saveAnimal(hatchling,restoredState)",from);
 const consumeIndex=runtime.indexOf("takeNestBoxEgg(state,egg.id)",from);
 assert.ok(saveIndex>=0&&consumeIndex>saveIndex,"hatchling state must be saved before egg removal");
});


test("breeding recovery preserves unresolved or corrupt journals and commits both parents before clearing",()=>{
 const start=runtime.indexOf("function recoverPendingBreedingTransaction(entity){");
 const end=runtime.indexOf("function commitBreedingTransaction",start);
 const section=runtime.slice(start,end);
 assert.match(section,/JSON\.parse\(String\(raw\)\)/);
 assert.match(section,/journal\.version!==1/);
 assert.match(section,/entity\.dimension\.getEntities\(\{type:journal\.partnerTypeId\}\)\.find\(candidate=>candidate\.id===journal\.partnerId\)/);
 assert.match(section,/if\(!partner\)return false/);
 assert.ok(section.indexOf("saveAnimal(partner,journal.partnerState)")<section.indexOf('setDynamicProperty("tfc:breeding_transaction","")'));
 assert.match(section,/if\(!saveAnimal\(partner,journal\.partnerState\)\|\|!saveAnimal\(entity,journal\.femaleState\)\)return false/);
});

test("manual feeding and watering roll back consumed inputs when animal state cannot be saved",()=>{
 const start=runtime.indexOf("async function animalInteract(player,entity){");
 const end=runtime.indexOf("function runFaunaSocialCohesion",start);
 const section=runtime.slice(start,end);
 const water=section.slice(section.indexOf('if(held.typeId==="tfc:water_vessel")'),section.indexOf("if(!profile.feedItems.includes"));
 assert.ok(water.indexOf('give(player,"tfc:fired_vessel",1)')<water.indexOf('take(player,"tfc:water_vessel",1)'));
 assert.match(water,/if\(!saveAnimal\(entity,wateredState\)\)/);
 assert.match(water,/waterReturned=give\(player,"tfc:water_vessel",1\)/);
 const feed=section.slice(section.indexOf("if(!profile.feedItems.includes"));
 assert.ok(feed.indexOf("if(!take(player,held.typeId,1))return")<feed.indexOf("if(!saveAnimal(entity,fedState))"));
 assert.match(feed,/const refunded=give\(player,held\.typeId,1\)/);
});

test("every custom-breeding runtime profile has explicit maturity and gestation data",()=>{
 const profiles=runtime.split("\n").filter(line=>line.includes("customBreeding:true")||line.includes('"customBreeding":true'));
 assert.ok(profiles.length>=10,"expected broad custom-breeding coverage");
 for(const line of profiles){
  const id=line.match(/"([^"]+)":\{/ )?.[1]??"unknown";
  assert.match(line,/"?adultAgeDays"?:/ ,id+" must define maturity");
  assert.match(line,/"?gestationDays"?:/ ,id+" must define gestation");
 }
});

test("livestock death state is persisted before the Bedrock entity is killed or removed",()=>{
 const start=runtime.indexOf("if(!state.isAlive){if(!saveAnimal(entity,state))return;");
 assert.ok(start>=0,"dead animal handling must persist its state before removal");
 const end=runtime.indexOf("tickArmadilloScuteProduction(entity,state)",start);
 const death=runtime.slice(start,end);
 const save=death.indexOf("saveAnimal(entity,state)");
 const kill=death.indexOf("entity.kill()");
 const fallback=death.indexOf("entity.remove()");
 assert.ok(save>=0&&kill>save,"failed state persistence must prevent the Bedrock death action");
 assert.ok(fallback>kill,"entity removal is only a fallback after the death pipeline fails");
 assert.match(death,/if\\(!saveAnimal\\(entity,state\\)\\)return;/);
});
