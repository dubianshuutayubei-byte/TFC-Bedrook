import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const runtime = readFileSync(join(root, "packs/behavior_pack/scripts/gameplay-runtime.js"), "utf8");
const catalog = readFileSync(join(root, "packs/behavior_pack/scripts/core/tfc-advancement-catalog.mjs"), "utf8");

test("static inventory_changed and multiple_all criteria are evaluated from player inventory", () => {
  assert.ok(runtime.includes("function getInventoryCriterionItems(entry)"));
  assert.ok(runtime.includes('rule.matchAll(/inventory_changed\\(\'([^\']+)\'/g)'));
  assert.ok(runtime.includes("criteria.every(criterion=>inventoryHasCriterion(container,criterion))"));
  assert.ok(runtime.includes("stack.hasTag(target)"));
  assert.ok(runtime.includes("recordInventoryAdvancements(player)"));
  assert.ok(runtime.includes("}},100);"));
});

test("official all-crops advancement requires every one of the 29 TFC seed items", () => {
  const start = runtime.indexOf("const TFC_ALL_CROP_SEED_ITEMS=Object.freeze([");
  const end = runtime.indexOf("));", start);
  const section = runtime.slice(start, end);
  const ids = [...section.matchAll(/"tfc:[^"]+_seed"/g)].map((match) => match[0]);
  assert.equal(ids.length, 29);
  assert.equal(new Set(ids).size, 29);
  assert.ok(runtime.includes('{id:"world.all_crops",criteria:TFC_ALL_CROP_SEED_ITEMS}'));
  assert.ok(runtime.includes("entry.criteria.every(criterion=>inventoryHasCriterion(container,criterion))"));
});

test("dynamic upstream criteria are skipped instead of being partially mis-awarded", () => {
  const start = runtime.indexOf("function getInventoryCriterionItems(entry)");
  const end = runtime.indexOf("\nfunction inventoryHasCriterion", start);
  const section = runtime.slice(start, end);
  assert.ok(section.includes('rule.includes("%")'));
  assert.ok(section.includes('rule.includes(" for ")'));
  assert.ok(section.includes('matches.length!==expected'));
});

test("gameplay uses official TFC advancement IDs rather than invented milestone IDs", () => {
  assert.ok(runtime.includes('recordAchievement(player,"story.knap_clay")'));
  assert.ok(runtime.includes('recordAchievement(player,"world.familiarity")'));
  assert.ok(runtime.includes('recordAchievement(player,"world.seeds")'));
  for (const invented of ["first_ore", "first_farmland", "first_crop", "first_fire", "first_animal", "first_stone_shard", "first_pottery", "first_copper", "first_bronze"]) {
    assert.equal(runtime.includes('recordAchievement(player,"' + invented + '")'), false);
  }
});

test("firepit, pot and grill placement use official TFC progress IDs", () => {
  assert.ok(runtime.includes("world.afterEvents.playerPlaceBlock.subscribe(event=>"));
  assert.ok(runtime.includes('if(placedId==="tfc:firepit")recordAchievement(player,"story.firepit")'));
  assert.ok(runtime.includes('else if(placedId==="tfc:pot")recordAchievement(player,"story.pot")'));
  assert.ok(runtime.includes('else if(placedId==="tfc:grill")recordAchievement(player,"story.grill")'));
});

test("charcoal forge progress is granted only after fuel state is persisted", () => {
  const start = runtime.indexOf("async function station(player,id,block)");
  const end = runtime.indexOf("\nfunction ", start + 20);
  const section = runtime.slice(start, end);
  const saved = section.indexOf("if(!fuelStateSaved)");
  const unlock = section.indexOf('recordAchievement(player,"story.forge")');
  assert.ok(start >= 0 && end > start);
  assert.ok(saved >= 0 && unlock > saved);
  assert.ok(section.includes('if(id==="charcoal_forge")'));
});

test("pottery progress is recorded only after successful unfired-pottery delivery", () => {
  const start = runtime.indexOf("async function shapePottery(player)");
  const end = runtime.indexOf("\nasync function crucibleStation(", start);
  const section = runtime.slice(start, end);
  const delivery = section.indexOf("if(!give(player,choice.id,1))");
  const unlock = section.indexOf('recordAchievement(player,"story.knap_clay")');
  assert.ok(start >= 0 && end > start);
  assert.ok(delivery >= 0 && unlock > delivery);
  assert.ok(section.includes('give(player,"minecraft:clay_ball",choice.amount)'));
});

test("clay knapping path uses the official pottery advancement after successful delivery", () => {
  const start = runtime.indexOf("async function knap(player)");
  const end = runtime.indexOf("\nfunction soilKey(", start);
  const section = runtime.slice(start, end);
  const delivery = section.indexOf('if(!give(player,"tfc:clay_vessel",1))');
  const unlock = section.indexOf('recordAchievement(player,"story.knap_clay")');
  assert.ok(start >= 0 && end > start);
  assert.ok(delivery >= 0 && unlock > delivery);
});

test("feeding progress is recorded only after animal state is saved", () => {
  const start = runtime.indexOf("async function animalInteract(player,entity)");
  const end = runtime.indexOf("\nfunction runFaunaSocialCohesion(", start);
  const section = runtime.slice(start, end);
  const saved = section.indexOf("if(!saveAnimal(entity,fedState))");
  const unlock = section.indexOf('recordAchievement(player,"world.familiarity")');
  assert.ok(start >= 0 && end > start);
  assert.ok(saved >= 0 && unlock > saved);
  assert.ok(section.indexOf('recordAchievement(player,"world.familiarity")') > section.indexOf("state=fedState"));
  assert.ok(section.includes('if(entity.typeId.startsWith("tfc:"))recordAchievement(player,"world.familiarity")'));
});

test("wild seed progress follows successful seed item spawn", () => {
  const start = runtime.indexOf("const seeds=WILD_SEED_DROPS[brokenId]");
  const end = runtime.indexOf("\n }catch(error)", start);
  const section = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.ok(section.includes("const delivered=spawnBreakDrop(player,seed,1,event.block.location)"));
  assert.ok(section.indexOf('if(delivered){recordAchievement(player,"world.seeds")') > section.indexOf("spawnBreakDrop"));
});


test("official gemologist advancement requires all nine TFC gem ores", () => {
  const start = runtime.indexOf("const TFC_GEM_ORE_ITEMS=Object.freeze([");
  const end = runtime.indexOf("]);", start);
  const section = runtime.slice(start, end);
  const ids = [...section.matchAll(/"tfc:ore\/[a-z_]+"/g)].map((match) => match[0]);
  assert.equal(ids.length, 9);
  assert.equal(new Set(ids).size, 9);
  assert.ok(runtime.includes('{id:"world.gemologist",criteria:TFC_GEM_ORE_ITEMS}'));
  for (const gem of ["amethyst", "diamond", "emerald", "lapis_lazuli", "opal", "pyrite", "ruby", "sapphire", "topaz"]) {
    assert.ok(section.includes('"tfc:ore/' + gem + '"'));
  }
});

test("official minerologist advancement requires all unique TFC mineral ores", () => {
  const start = runtime.indexOf("const TFC_ALL_MINERAL_ORE_ITEMS=Object.freeze([");
  const end = runtime.indexOf("]);", start);
  const section = runtime.slice(start, end);
  const ids = [...section.matchAll(/"tfc:ore\/[a-z_]+"/g)].map((match) => match[0]);
  assert.equal(ids.length, 16);
  assert.equal(new Set(ids).size, 16);
  assert.ok(runtime.includes('{id:"world.minerologist",criteria:TFC_ALL_MINERAL_ORE_ITEMS}'));
  for (const mineral of ["bituminous_coal", "lignite", "graphite", "cinnabar", "cryolite", "saltpeter", "sulfur", "sylvite", "borax", "gypsum", "lapis_lazuli", "halite", "diamond", "emerald", "amethyst", "opal"]) {
    assert.ok(section.includes('"tfc:ore/' + mineral + '"'));
  }
});


test("official nickel advancement requires all four garnierite grades", () => {
  const start = runtime.indexOf("const TFC_NICKEL_ORE_ITEMS=Object.freeze([");
  const end = runtime.indexOf("]);", start);
  const section = runtime.slice(start, end);
  const ids = [...section.matchAll(/"tfc:ore\/[a-z_]+"/g)].map((match) => match[0]);
  assert.equal(ids.length, 4);
  assert.equal(new Set(ids).size, 4);
  assert.ok(runtime.includes('{id:"world.nickel",criteria:TFC_NICKEL_ORE_ITEMS}'));
});

test("official iron advancement requires hematite, limonite and magnetite nuggets", () => {
  const start = runtime.indexOf("const TFC_IRON_ORE_PIECES=Object.freeze([");
  const end = runtime.indexOf("]);", start);
  const section = runtime.slice(start, end);
  const ids = [...section.matchAll(/"tfc:ore\/[a-z_]+"/g)].map((match) => match[0]);
  assert.equal(ids.length, 3);
  assert.equal(new Set(ids).size, 3);
  assert.ok(runtime.includes('{id:"world.iron",criteria:TFC_IRON_ORE_PIECES}'));
});

test("official artist advancement requires all 16 vanilla dye colors", () => {
  const start = runtime.indexOf("const TFC_ALL_DYES=Object.freeze([");
  const end = runtime.indexOf("]);", start);
  const section = runtime.slice(start, end);
  const ids = [...section.matchAll(/"minecraft:[a-z_]+_dye"/g)].map((match) => match[0]);
  assert.equal(ids.length, 16);
  assert.equal(new Set(ids).size, 16);
  assert.ok(runtime.includes('{id:"world.artist",criteria:TFC_ALL_DYES}'));
});


test("official coral reef and deep ocean trench achievements are connected to player biome checks", () => {
  const start = runtime.indexOf("function recordBiomeAdvancements(player){");
  const end = runtime.indexOf("\n}\n", start) + 3;
  const section = runtime.slice(start, end);
  assert.ok(section.includes('biomeName==="ocean_reef"'));
  assert.ok(section.includes('recordAchievement(player,"world.coral_reef")'));
  assert.ok(section.includes('biomeName==="deep_ocean_trench"'));
  assert.ok(section.includes('recordAchievement(player,"world.trench")'));
  assert.ok(runtime.includes("recordInventoryAdvancements(player);recordBiomeAdvancements(player);"));
});

test("official catalog includes the complete 115-entry TFC advancement definition set", () => {
  const ids = [...catalog.matchAll(/"id":"(story|world)\.[^"]+"/g)].map((match) => match[0]);
  assert.equal(ids.length, 115);
  assert.ok(catalog.includes('"id":"story.root"'));
  assert.ok(catalog.includes('"id":"world.root"'));
});

test("official full-nutrition achievement unlocks only after all five nutrition categories reach 100", () => {
  const start = runtime.indexOf("function food(event,params)");
  const end = runtime.indexOf("function tickFoodContainerFreshness", start);
  const section = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.ok(section.includes('["grain","fruit","vegetables","protein","dairy"].every(category=>Number(nutritionTotals[category]??0)>=100)'));
  assert.ok(section.indexOf("p.setDynamicProperty(STATE_KEY") < section.indexOf('recordAchievement(p,"world.full_nutrition")'));
  assert.ok(catalog.includes('"id":"world.full_nutrition"'));
});

test("official adventuring time tracks every unique TFC 1.21 biome persistently", () => {
  const start = runtime.indexOf("const TFC_OFFICIAL_BIOMES_1_21=Object.freeze([");
  const end = runtime.indexOf("]);", start);
  const section = runtime.slice(start, end);
  const ids = [...section.matchAll(/"([a-z0-9_]+)"/g)].map((match) => match[1]);
  assert.ok(ids.length >= 100);
  assert.equal(ids.length, new Set(ids).size);
  assert.ok(runtime.includes('const VISITED_BIOMES_KEY="tfc:visited_biomes"'));
  assert.ok(runtime.includes('player.setDynamicProperty(VISITED_BIOMES_KEY,JSON.stringify(visited))'));
  assert.ok(runtime.includes('recordAchievement(player,"world.adventuring_time")'));
  assert.ok(runtime.includes('if(!TFC_OFFICIAL_BIOMES_1_21.includes(biomeName))return'));
});

test("safe static multiple-all advancement groups are connected to inventory scanning", () => {
  const groups = ["story.bronze_age","story.quern","story.glass_colors","story.glassworking_tools","story.lens","world.coal"];
  for (const id of groups) assert.ok(runtime.includes('{id:"' + id + '",criteria:'));
  assert.ok(runtime.includes('"tfc:handstone","tfc:quern"'));
  assert.ok(runtime.includes('"minecraft:compass","minecraft:daylight_detector","minecraft:spyglass"'));
  assert.ok(runtime.includes('"tfc:ore/lignite","tfc:ore/bituminous_coal"'));
});

test("official volcano achievement requires every official volcanic biome", () => {
  const start = runtime.indexOf("const TFC_VOLCANIC_BIOMES_1_21=Object.freeze([");
  const end = runtime.indexOf("]);", start);
  const section = runtime.slice(start, end);
  const ids = [...section.matchAll(/"([a-z0-9_]+)"/g)].map((match) => match[1]);
  assert.ok(ids.length >= 10);
  assert.ok(ids.every((id) => id.includes("volcanic")));
  assert.ok(runtime.includes('TFC_VOLCANIC_BIOMES_1_21.every(id=>visited.includes(id))'));
  assert.ok(runtime.includes('recordAchievement(player,"world.volcano")'));
});

test("animal kill advancements require a player as the direct damage source", () => {
  const start = runtime.indexOf("world.afterEvents.entityDie.subscribe(event=>{");
  const end = runtime.indexOf("world.afterEvents.playerPlaceBlock.subscribe", start);
  const section = runtime.slice(start, end);
  assert.ok(section.includes("event.damageSource?.damagingEntity"));
  assert.ok(section.includes('killer?.typeId==="minecraft:player"&&ANIMAL_PROFILES[entity.typeId]'));
  assert.ok(section.includes('recordAchievement(killer,"world.hunter")'));
  assert.ok(section.includes('recordAchievement(killer,"world.glow_hunter")'));
  assert.ok(section.includes('recordAchievement(killer,"world.bear_hunter")'));
});

test("globe-trotter advancement persists both official z-coordinate extremes", () => {
  assert.ok(runtime.includes('const GLOBE_TROTTER_KEY="tfc:globe_trotter_extremes"'));
  assert.ok(runtime.includes("z>=9999?[\"positive\"]:[]"));
  assert.ok(runtime.includes("z<=-9999?[\"negative\"]:[]"));
  assert.ok(runtime.includes('next.includes("positive")&&next.includes("negative")'));
  assert.ok(runtime.includes('recordAchievement(player,"world.globe_trotter")'));
});

test("full-fertilizer advancement requires persisted farmland with all three nutrients at 100", () => {
  const occurrences = runtime.match(/\["nitrogen","phosphorus","potassium"\]\.every\(nutrient=>Number\(nextSoil\[nutrient\]\?\?0\)>=100\)\)recordAchievement\(player,"world\.full_fertilizer"\)/g) ?? [];
  assert.equal(occurrences.length, 2);
  assert.ok(runtime.includes('const nextSoil=applyFertilizer(soil,fertilizer.nutrients);if(!writeWorldState(soilKey(block),nextSoil))'));
  assert.ok(runtime.includes('recordAchievement(player,"world.full_fertilizer")'));
});

test("rotten compost kills a crop and unlocks its official achievement only after state persistence", () => {
  assert.ok(runtime.includes('if(held?.typeId==="tfc:rotten_compost")'));
  assert.ok(runtime.includes('writeWorldState(posKey(block,"crop_expired"),true)'));
  assert.ok(runtime.includes('recordAchievement(player,"world.rotten_compost")'));
  assert.ok(runtime.indexOf('writeWorldState(posKey(block,"crop_expired"),true)') < runtime.indexOf('recordAchievement(player,"world.rotten_compost")'));
  assert.ok(runtime.includes('give(player,"tfc:rotten_compost",1)'));
});

test("compost achievement unlocks only after successful compost output spawn", () => {
  const spawn = runtime.indexOf("const dropped=block.dimension.spawnItem(createOutputStack(output.itemId,output.amount)");
  const unlock = runtime.indexOf('recordAchievement(player,"world.compost")');
  assert.ok(spawn >= 0 && unlock > spawn);
  assert.ok(runtime.includes('if(output.itemId==="tfc:compost")recordAchievement(player,"world.compost")'));
  assert.ok(runtime.includes('if(!dropped){if(!writeWorldState(key,state))'));
});

test("bread consumption and clay-ball use unlock their official inventory achievements", () => {
  assert.ok(runtime.includes('if(itemId==="tfc:bread")recordAchievement(p,"world.bread")'));
  assert.ok(runtime.includes('if(player?.typeId==="minecraft:player"&&stack?.typeId==="minecraft:clay_ball")recordAchievement(player,"story.find_clay")'));
});

test("eating spoiled food unlocks the official rotten-food achievement after food state is saved", () => {
  assert.ok(runtime.includes('if(itemId==="tfc:spoiled_food")recordAchievement(p,"world.eat_rotten_food")'));
  assert.ok(runtime.indexOf('p.setDynamicProperty(STATE_KEY,serializePlayerState(result.playerState))') < runtime.indexOf('if(itemId==="tfc:spoiled_food")recordAchievement(p,"world.eat_rotten_food")'));
});

test("all-crops achievement remembers each official seed acquired over time", () => {
  assert.ok(runtime.includes('const CROP_SEEDS_SEEN_KEY="tfc:crop_seeds_seen"'));
  assert.ok(runtime.includes("function recordCropSeedCriteria(player,acquiredItemId=null)"));
  assert.ok(runtime.includes('player.setDynamicProperty(CROP_SEEDS_SEEN_KEY,serialized)'));
  assert.ok(runtime.includes('TFC_ALL_CROP_SEED_ITEMS.every(id=>seen.has(id))'));
  assert.ok(runtime.includes('world.afterEvents.entityPickupItem.subscribe(event=>{const player=event.entity;if(player?.typeId==="minecraft:player")recordCropSeedCriteria(player,event.itemStack?.typeId??null);})'));
  assert.ok(runtime.includes("recordCropSeedCriteria(player);"));
});

test("official fruit achievement requires eating all twenty TFC fruit foods", () => {
  const ids = ["blackberry","blueberry","bunchberry","cloudberry","cranberry","elderberry","gooseberry","raspberry","snowberry","strawberry","wintergreen_berry","banana","cherry","green_apple","lemon","olive","orange","peach","plum","red_apple"].map(id => "tfc:food/" + id);
  const start = runtime.indexOf("const TFC_OFFICIAL_FRUIT_FOOD_IDS=Object.freeze([");
  const end = runtime.indexOf("\nconst EATEN_FRUIT_KEY", start);
  const section = runtime.slice(start, end);
  assert.deepEqual([...section.matchAll(/"([a-z_]+)"/g)].map(match => "tfc:food/" + match[1]), ids);
  assert.ok(runtime.includes('const EATEN_FRUIT_KEY="tfc:eaten_fruit_foods"'));
  assert.ok(runtime.includes("function recordEatenFruit(player,itemId)"));
  assert.ok(runtime.includes('TFC_OFFICIAL_FRUIT_FOOD_IDS.every(id=>next.includes(id))'));
  assert.ok(runtime.includes('recordAchievement(player,"world.fruit")'));
  assert.ok(runtime.includes("recordEatenFruit(p,itemId)"));
});
