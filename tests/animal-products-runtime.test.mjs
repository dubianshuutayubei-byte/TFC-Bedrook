import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");

test("cow milk requires an adult female meeting health and needs thresholds",()=>{
 assert.match(runtime,/requiredSex:"female",minimumAgeDays:profile\.adultAgeDays,minimumHealth:40,maximumHunger:60,maximumThirst:60/);
 assert.match(runtime,/give\(player,"tfc:milk_bottle",1\)/);
 assert.match(runtime,/recordProduct\(state,currentDay,\{maxUses:profile\.maxUses\?\?Infinity,oldDayDelay:1\+Math\.floor\(Math\.random\(\)\*5\)\}\)/);
});

test("sheep wool uses TFC product logic and oviparous animals use nest boxes",()=>{
 assert.match(runtime,/profile\.wooly\?"\\n産出: 羊毛（TFC式のハサミ操作、"/);
 assert.match(runtime,/productCooldownDays:OFFICIAL_LIVESTOCK_LIFECYCLE\.sheep\.productCooldownDays,productFamiliarityMin:15,familiarityCap:35/);
 assert.match(runtime,/function shearAnimal\(player,entity\)/);
 assert.match(runtime,/give\(player,"tfc:wool",amount\)/);
 assert.match(runtime,/産出: 卵（巣箱へ自動産卵）/);
 assert.match(runtime,/function layAnimalEgg\(entity,state,profile,currentDay\)/);
 assert.match(runtime,/eggSpecies:"chicken"/);
 assert.match(runtime,/nearbyBreedingPair\(nest,entity\.typeId\)/);
 assert.doesNotMatch(runtime,/spawnItem\(new ItemStack\("minecraft:white_wool"/);
});

test("egg laying uses the last committed lay as a retry-stable idempotency token",()=>{
 assert.ok(runtime.includes("const eggId=\"hen-\"+encodeURIComponent(String(entity.id))+\"-\"+String(state.lastEggAt)"));
 assert.ok(runtime.includes("stored.eggs?.some(egg=>egg.id===eggId)"));
 assert.ok(!runtime.includes("eggWindow"));
});

test("livestock status displays age, needs, health and product instructions",()=>{
 for(const label of ["性別: ","年齢: ","空腹: ","渇き: ","健康: ","なつき度: ","産出: 牛乳","産出: 羊毛","産出: 卵"])assert.ok(runtime.includes(label),label);
});

test("milk collection uses the exact official TFC minimum familiarity of 0.15",()=>{
 assert.ok(runtime.includes('"minecraft:cow":{adultAgeDays:OFFICIAL_LIVESTOCK_LIFECYCLE.cow.adultAgeDays,speciesId:"cow",displayName:"ウシ",gestationDays:OFFICIAL_LIVESTOCK_LIFECYCLE.cow.gestationDays,childCount:OFFICIAL_LIVESTOCK_LIFECYCLE.cow.childCount,maxUses:OFFICIAL_LIVESTOCK_LIFECYCLE.cow.maxUses,productCooldownDays:OFFICIAL_LIVESTOCK_LIFECYCLE.cow.productCooldownDays,productFamiliarityMin:15'));
 assert.ok(runtime.includes('"minecraft:goat":{speciesId:"goat",displayName:"ヤギ",adultAgeDays:OFFICIAL_LIVESTOCK_LIFECYCLE.goat.adultAgeDays,gestationDays:OFFICIAL_LIVESTOCK_LIFECYCLE.goat.gestationDays,childCount:OFFICIAL_LIVESTOCK_LIFECYCLE.goat.childCount,maxUses:OFFICIAL_LIVESTOCK_LIFECYCLE.goat.maxUses,productCooldownDays:OFFICIAL_LIVESTOCK_LIFECYCLE.goat.productCooldownDays,productFamiliarityMin:15'));
});


test("milk and wool cooldowns use fractional world days, not animal age",()=>{
 assert.match(runtime,/function currentAnimalDay\(\)\{return world\.getDay\(\)\+world\.getTimeOfDay\(\)\/24000;\}/);
 assert.match(runtime,/const currentDay=currentAnimalDay\(\),minimumFamiliarity=profile\.productFamiliarityMin\?\?0,cooldown=profile\.productCooldownDays\?\?1/);
 assert.match(runtime,/const state=animalState\(entity\);if\(!state\)return;if\(!state\.isAlive\)\{player\.sendMessage\("§e死亡した動物からは羊毛を採取できません。"\);return;\}const currentDay=currentAnimalDay\(\),minimumFamiliarity=profile\.productFamiliarityMin\?\?16,cooldown=profile\.productCooldownDays\?\?7/);
});

test("sheep shearing uses TFC wool production familiarity, cooldown and per-animal uses",()=>{
 assert.match(runtime,/world\.beforeEvents\.playerInteractWithEntity\.subscribe/);
 assert.match(runtime,/if\(profile\.wooly&&held\?\.typeId==="minecraft:shears"\)/);
 assert.match(runtime,/function shearAnimal\(player,entity\)/);
 assert.match(runtime,/minimumFamiliarity=profile\.productFamiliarityMin\?\?16,cooldown=profile\.productCooldownDays\?\?7/);
 assert.match(runtime,/requiredFamiliarity:minimumFamiliarity,cooldownDays:cooldown/);
 assert.match(runtime,/give\(player,"tfc:wool",amount\)/);
 assert.match(runtime,/durability\.damage\+=1/);
});

test("product timing uses fractional world calendar days rather than animal age",()=>{
 assert.match(runtime,/function currentAnimalDay\(\)\{return world\.getDay\(\)\+world\.getTimeOfDay\(\)\/24000;\}/);
 assert.match(runtime,/const currentDay=currentAnimalDay\(\),minimumFamiliarity=profile\.productFamiliarityMin\?\?0,cooldown=profile\.productCooldownDays\?\?1/);
 assert.match(runtime,/recordProduct\(state,currentDay,\{maxUses:profile\.maxUses\?\?Infinity,oldDayDelay:1\+Math\.floor\(Math\.random\(\)\*5\)\}\)/);
});

test("sheep status shows remaining wool regrowth time and specific failure reasons",()=>{
 assert.match(runtime,/再生待ち: "\+\(state\.hasProduced\?Math\.max\(0,profile\.productCooldownDays-\(currentAnimalDay\(\)-state\.lastProductAt\)\)/);
 assert.match(runtime,/この動物はまだ成熟していません/);
 assert.match(runtime,/なつき度を.*以上にしてください/);
 assert.match(runtime,/羊毛が再生するまであと/);
});

test("dairy collection reports familiarity, regrowth, and animal-condition blockers separately",()=>{
 assert.match(runtime,/なつき度を.*以上にしてください/);
 assert.match(runtime,/次回の乳採取まであと/);
 assert.match(runtime,/乳畜の健康・空腹・渇きを回復させてください/);
 assert.match(runtime,/老齢化し、乳を産出できません/);
});

test("all four official TFC wool-producing mammals are connected, including Bactrian camel",()=>{
 for(const id of ["minecraft:sheep","tfc:alpaca","tfc:musk_ox","tfc:bactrian_camel"]){
  const line=runtime.split("\n").find(value=>value.includes('"'+id+'":'));
  assert.ok(line,id+" runtime profile must exist");
  assert.match(line,/"?wooly"?:true/,id+" must use the wool product path");
 }
 const camel=runtime.split("\n").find(value=>value.includes('"tfc:bactrian_camel":'));
 assert.ok(camel,"Bactrian camel runtime profile must exist");
 assert.match(camel,/"adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.bactrian_camel\.adultAgeDays/);
 assert.match(camel,/"productCooldownDays":OFFICIAL_LIVESTOCK_LIFECYCLE\.bactrian_camel\.productCooldownDays/);
 assert.match(camel,/"maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE\.bactrian_camel\.maxUses/);
 assert.match(runtime,/give\(player,"tfc:wool",amount\)/);
});

test("nest-box egg fertilization excludes dead, unhealthy, and expired livestock",()=>{
 assert.match(runtime,/if\(!state\.isAlive\|\|state\.health<=0\|\|state\.lifeStage!=="adult"\|\|state\.ageDays<\(profile\?\.adultAgeDays\?\?0\)\|\|state\.familiarity<30\|\|\(state\.oldDay>=0&&currentTime>state\.oldDay\)\|\|lastFedAt<0\|\|currentTime-lastFedAt>1\)continue;/);
});

test("unknown animal sex is not exposed or used until its initialization is persisted",()=>{
 assert.ok(runtime.includes('if(state.sex==="unknown"){const originalState=state;state={...state,sex:profile.fixedSex??(Math.random()<0.5?"male":"female")};if(!saveAnimal(entity,state))'));
 assert.ok(runtime.includes('state.sex==="female"?"メス":state.sex==="male"?"オス":"未確定"'));
});

test("dead animals cannot be sheared or interacted with for care",()=>{
 assert.match(runtime,/const state=animalState\(entity\);if\(!state\)return;if\(!state\.isAlive\)\{player\.sendMessage\("§e死亡した動物からは羊毛を採取できません。"/);
 assert.match(runtime,/if\(!state\.isAlive\)\{player\.sendMessage\("§e死亡した動物には操作できません。"/);
});

test("item delivery rolls back partial inventory additions when dropped remainder cannot spawn",()=>{
 assert.match(runtime,/function give\(p,id,n=1\)\{[\s\S]*const before=count\(p,id\)/);
 assert.match(runtime,/if\(!dropped\)\{[\s\S]*const added=Math\.max\(0,count\(p,id\)-before\);[\s\S]*take\(p,id,added\)/);
 assert.match(runtime,/item delivery failed:/);
});

test("milk delivery failure retains the production cooldown to prevent duplicate output",()=>{
 const start=runtime.indexOf('if(!give(player,"tfc:milk_bottle",1))');
 const end=runtime.indexOf('player.sendMessage("§a乳を採取しました。")',start);
 const block=runtime.slice(start,end);
 assert.match(block,/production cooldown retained to prevent duplicate output/);
 assert.match(block,/give\(player,"minecraft:glass_bottle",1\)/);
 assert.doesNotMatch(block,/saveAnimal\(entity,state\)/);
});

test("wool production journal recovers cooldown after an interrupted delivery without duplicating output",()=>{
 assert.match(runtime,/function recoverPendingWoolTransaction\(entity\)/);
 assert.match(runtime,/setDynamicProperty\("tfc:wool_transaction",JSON\.stringify\(\{version:1,productState\}\)\)/);
 assert.match(runtime,/if\(!recoverPendingWoolTransaction\(entity\)\)return null/);
 assert.match(runtime,/wool delivery failed; production cooldown retained to prevent duplicate output/);
 assert.match(runtime,/wool journal cleanup deferred; next interaction will safely reapply the same production state/);
});
test("wool delivery failure restores shears but retains the at-most-once production record",()=>{
 const start=runtime.indexOf('if(!give(player,"tfc:wool",amount))');
 const end=runtime.indexOf('try{entity.setDynamicProperty("tfc:wool_transaction","")}',start);
 const block=runtime.slice(start,end);
 assert.match(runtime,/toolBefore=container\?\.getItem\(toolSlot\)\?\.clone\(\)/);
 assert.match(block,/container\.setItem\(toolSlot,toolBefore\)/);
 assert.doesNotMatch(block,/saveAnimal\(entity,state\)/);
 assert.match(block,/重複防止のため今回の産出記録は維持されます/);
});

test("armadillo scute timer rolls back when item spawning throws or returns no entity",()=>{
 const start=runtime.indexOf("function tickArmadilloScuteProduction(entity,state){");
 const end=runtime.indexOf("\nfunction animalState(entity)",start);
 const block=runtime.slice(start,end);
 assert.match(block,/let previous=null,clockAdvanced=false/);
 assert.match(block,/clockAdvanced=true;[\s\S]*spawnItem\(new ItemStack\("minecraft:armadillo_scute",1\)/);
 assert.match(block,/if\(!dropped\)throw new Error\("scute item spawn returned no entity"\)/);
 assert.match(block,/if\(clockAdvanced\)\{try\{entity\.setDynamicProperty\("tfc:armadillo_last_scute_tick",previous\)/);
});

test("milk production journal makes interrupted delivery at-most-once and recoverable",()=>{
 assert.match(runtime,/function recoverPendingMilkTransaction\(entity\)/);
 assert.match(runtime,/setDynamicProperty\("tfc:milk_transaction",JSON\.stringify\(\{version:1,productState\}\)\)/);
 assert.match(runtime,/recoverPendingMilkTransaction\(entity\)/);
 assert.match(runtime,/milk delivery failed; production cooldown retained to prevent duplicate output/);
 assert.doesNotMatch(runtime,/milk product rollback could not be persisted/);
});
test("milk bottle refund failures are surfaced instead of silently ignored",()=>{
 assert.match(runtime,/milk bottle refund failed/);
});


test("nest-box runtime consumes a fertilized egg only after its hatchling is safely initialized",()=>{
 assert.match(runtime,/takeHatchedNestBoxEgg\(state,egg\.id\)/);
 assert.match(runtime,/if\(!consumed\.egg\)throw new Error\("hatched egg could not be committed from nest state"\)/);
 assert.match(runtime,/import \{ addNestBoxEgg, advanceNestBoxIncubation, takeNestBoxEgg, takeHatchedNestBoxEgg \} from "\.\/core\/nest-box-service\.mjs"/);
});
