import { EquipmentSlot, ItemStack, system, world } from "@minecraft/server";
import { serializeRecoverableItemStack, restoreRecoverableItemStack } from "./core/drop-item-stack-codec.mjs";
import { createDropJournal, enqueueRecoverableDrops } from "./core/drop-recovery-service.mjs";
import { loadWorldDropJournal, saveWorldDropJournal } from "./core/drop-recovery-storage.mjs";
import { processDropRecoveryBatch } from "./core/drop-recovery-worker.mjs";
import { ActionFormData, ModalFormData } from "@minecraft/server-ui";
import { deserializePlayerState, serializePlayerState } from "./core/player-state-service.mjs";
import { consumeFood } from "./core/food-service.mjs";
import { readStackFreshness, advanceStackFreshness, writeStackFreshness } from "./core/food-stack-service.mjs";
import { createLargeVesselState, insertLargeVesselItem, removeLargeVesselItem, toggleLargeVesselSeal, advanceLargeVesselState } from "./core/large-vessel-service.mjs";
import { createSmallVesselState, insertSmallVesselItem, removeSmallVesselItem, advanceSmallVesselState } from "./core/small-vessel-service.mjs";
import { createFireState, addFuel, advanceFire, canProcessAtTemperature } from "./core/firepit-service.mjs";
import { createSoilState, advanceSoilHydration, calculateElapsedSoilHours, evaluateCropGrowth, calculateStandardCropYield, calculatePickableCropYield, accumulateCropYieldQuality, calculateCropNutrientSatisfaction, calculateCropTotalGrowthDelta, applyFertilizer, advanceCropNutrientCycle, inferSoilTypeFromBlockId, inferSoilFertilityClassFromBiomeId, advanceCropGrowthProgress, calculateCropGrowthAllocation, canCropGrowAtLightLevel, CROP_GROWTH_POINTS_PER_HOUR, advanceCropLifecycle, evaluateCropPlantingConditions, canHarvestCrop, resolveTwoBlockCropBreak } from "./core/agriculture-service.mjs";
import { planCropOutputDelivery } from "./core/crop-harvest-inventory-service.mjs";
import { CROP_PROFILES } from "./core/crop-profiles.mjs";
import { evaluateCropSeason, getCropSeasonFromMonthIndex, isWildCropMatureInMonthIndex } from "./core/crop-season-cycle-service.mjs";
import { FRUIT_PLANT_PROFILES } from "./core/fruit-plant-profiles.mjs";
import { createFruitPlantState, advanceFruitPlantState, harvestFruitPlant, createFruitTreeSaplingState, advanceFruitTreeSaplingState, validateFruitTreeSaplingState } from "./core/fruit-plant-service.mjs";
import { evaluateFruitPlantClimate } from "./core/fruit-plant-climate-profiles.mjs";
import { getFruitTreeStructureLayout } from "./core/fruit-tree-structure.mjs";
import { canFruitTreeBranchSurvive, createFruitTreeBranchBlockStates, evaluateFruitTreeLeafSupport, createFruitTreeBranchGrowthState, advanceFruitTreeBranchGrowthState, resetFruitTreeBranchGrowthState, evaluateFruitTreeBranchClimate, getFruitTreeBranchStageFromStem, consumeFruitTreeBranchGrowthCycles, createFruitTreeSaplingMatureBranchState, canFruitTreeSaplingSurviveOnBranch, canFruitTreeSaplingSurviveOnSoil, FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS, FRUIT_TREE_BRANCH_CALENDAR_TICKS_PER_DAY } from "./core/fruit-tree-branch-service.mjs";
import { FRUIT_PLANT_CLIMATE_PROFILES } from "./core/fruit-plant-climate-profiles.mjs";
const TFC_PLANTABLE_FRUIT_BUSH_BLOCKS=Object.freeze(["cranberry","blackberry","raspberry","blueberry","elderberry","snowberry","bunchberry","gooseberry","cloudberry","strawberry","wintergreen_berry"].map(id=>"tfc:plant/"+id+"_bush").concat(["tfc:plant/banana_plant"]));
const TFC_FRUIT_TREE_LEAF_BLOCKS=Object.freeze(["cherry","green_apple","lemon","olive","orange","peach","plum","red_apple"].map(id=>"tfc:plant/"+id+"_leaves"));

import { recordRuntimeTask } from "./core/runtime-diagnostics.mjs";
const CROP_NUTRIENT_DEMAND_TOTALS=Object.freeze(Object.fromEntries(
 Object.entries(CROP_PROFILES).map(([cropType,profile])=>[
  cropType,Object.values(profile.nutrientDemand??{}).reduce((sum,value)=>sum+Math.max(0,Number(value)||0),0)
 ])
));
const SOIL_WATER_SCAN_OFFSETS=Object.freeze(Array.from({length:25},(_,index)=>({x:index%5-2,z:Math.floor(index/5)-2})));
const CROP_WATER_SCAN_OFFSETS=Object.freeze(
 [-1,0,1].flatMap(dx=>[-1,0,1].flatMap(dz=>dx||dz?[-1,0,1].map(dy=>({x:dx,y:dy,z:dz})):[]))
);
const CROP_SUPPORT_SCAN_OFFSETS=Object.freeze(
 [[1,0],[-1,0],[0,1],[0,-1]].flatMap(([x,z])=>[0,1].map(y=>({x,y,z})))
);
import { getFaunaPrey, getFaunaPredators, normalizeFaunaSpeciesId, getFaunaEscapeImpulse, getNearestFaunaCandidate } from "./core/fauna-ecology-service.mjs";
import { hasFaunaDiet, hasFaunaDietItem } from "./core/fauna-diet-service.mjs";
import { getFaunaCohesionVector, getFaunaSocialRange, isFaunaSocialSpecies } from "./core/fauna-social-service.mjs";
import { getFaunaGroundForageProfile } from "./core/fauna-ground-forage-service.mjs";
import { getFoxForagePlantId } from "./core/fauna-berry-forage-service.mjs";
import { getFaunaForageBlocks } from "./core/fauna-forage-service.mjs";
import { createAnimalState, createAnimalOffspringState, initializeAnimalLifeStage, syncAnimalHealth, advanceAnimalNeeds, advanceAnimalFamiliarityDecay, canFeedAnimal, feedAnimal, waterAnimal, canBreed, beginPregnancy, advancePregnancy, grazeAnimal, canProduce, recordProduct, recordBreedingUse, canLayEgg, recordEggLaid, getOffspringCount, evaluateOfficialFaunaHabitat, tfcMonthFromDay } from "./core/fauna-service.mjs";
import { OFFICIAL_FAUNA_HABITATS_1_21 } from "./core/official-fauna-habitat-profiles.mjs";
import { OFFICIAL_LIVESTOCK_LIFECYCLE } from "./core/official-livestock-lifecycle.mjs";
import { addNestBoxEgg, advanceNestBoxIncubation, takeNestBoxEgg, consumeHatchedNestBoxEgg } from "./core/nest-box-service.mjs";
import { getStationRecipes } from "./core/processing-recipes.mjs";
import { addCompostInput, advanceComposterState, calculateComposterReadyTicks, classifyCompostInput, createComposterState, extractComposterOutput, getComposterStage } from "./core/composter-service.mjs";
import { addBarrelFluid, addBarrelItem, advanceBarrelState, collectBarrelFluid, collectBarrelOutput, createBarrelState, removeBarrelItem, startBarrelJob, toggleBarrelSeal } from "./core/barrel-service.mjs";
import { initializeArmadilloScuteClock, isArmadilloScuteDue } from "./core/armadillo-service.mjs";
import { getAnimalHideDrop } from "./core/animal-hide-service.mjs";
import { isWaterBlock, sampleLocalWaterColumn } from "./core/aquatic-habitat-service.mjs";
import { isStationJobDue, getPendingStationOutputs, markStationOutputDelivered, markStationJobRecoverable, calculateStationFoodFreshness, advanceStationFoodFreshness } from "./core/station-job-service.mjs";
import { normalizeDimensionId, inferBiomeRainfallMultiplierFromBiomeId, getBiomeAverageRainfallMm } from "./core/environment-service.mjs";
import { createWeatherHistoryLedger, deserializeWeatherHistoryLedger, serializeWeatherHistoryLedger, seedWeatherStream, recordWeatherTransition } from "./core/weather-history-service.mjs";
import { integrateTfcWeatherRainfall } from "./core/tfc-weather-integration.mjs";
import { calculateTfcTemperatureAtPosition, getBiomeClimateProfile, getTfcCalendarDate, sampleTfcDailyTemperatureRandoms, adjustTfcAverageTemperatureForElevation, calculateTfcAverageSeasonalRainfallFactor, isTfcNorthernHemisphere } from "./core/climate-service.mjs";
import { findMatchingAlloys } from "./core/metal-service.mjs";
import { classifyTemperature, coolItemTemperature } from "./core/heat-service.mjs";
import { HEATED_METAL_PROFILES } from "./core/metal-vessel-item-bridge.mjs";
import { addHeldHeatedIngotToCrucible, pourHeldMold, coolHeldMold, extractHeldMold, inspectCrucible } from "./core/metal-vessel-gameplay-service.mjs";
import { summarizeOreSamples, getProspectingOreBlockMap } from "./core/geology-service.mjs";
import { getOreBlockDropMap } from "./core/ore-drop-service.mjs";
import { ACHIEVEMENTS, unlockAchievement, serializeAchievementState, deserializeAchievementState } from "./core/achievement-service.mjs";

const TFC_ORE_BLOCK_DROPS=getOreBlockDropMap();
const STATE_KEY="tfc:player_state",PROGRESS_KEY="tfc:knapping_progress";
const ACHIEVEMENT_STATE_KEY="tfc:achievements";
const ACHIEVEMENT_TITLES=new Map(ACHIEVEMENTS.map(entry=>[entry.id,entry.title]));
function recordAchievement(player,id){
 if(!player||player.typeId!=="minecraft:player")return false;
 try{
  const raw=player.getDynamicProperty(ACHIEVEMENT_STATE_KEY);
  const current=deserializeAchievementState(typeof raw==="string"?raw:"");
  const result=unlockAchievement(current,id,system.currentTick);
  if(!result.unlocked)return false;
  player.setDynamicProperty(ACHIEVEMENT_STATE_KEY,serializeAchievementState(result.state));
  const title=ACHIEVEMENT_TITLES.get(id);if(!title)return false;
  player.sendMessage("§6[TFC進捗達成] §e"+title);
  return true;
 }catch(error){console.warn("[TFC-Bedrook] achievement save failed:",id,error);return false;}
}

function getInventoryCriterionItems(entry){
 const rule=entry.sourceRule;
 if(typeof rule!=="string"||rule.includes("%")||rule.includes(" for ")||rule.includes("[本家条件"))return [];
 const matches=[...rule.matchAll(/inventory_changed\('([^']+)'/g)].map(match=>match[1]);
 const expected=(rule.match(/inventory_changed\(/g)||[]).length;
 if(!matches.length||matches.length!==expected)return [];
 return matches;
}

function inventoryHasCriterion(container,criterion){
 const isTag=criterion.startsWith("#"),target=isTag?criterion.slice(1):criterion;
 for(let slot=0;slot<container.size;slot++){
  const stack=container.getItem(slot);
  if(!stack||stack.amount<=0)continue;
  if(!isTag&&stack.typeId===target)return true;
  if(isTag){
   try{if(stack.hasTag(target))return true;}catch{}
  }
 }
 return false;
}

// Official TFC 1.21.x CROPS list mapped to this Bedrock pack's seed item IDs.
const TFC_ALL_CROP_SEED_ITEMS=Object.freeze([
 "tfc:cassava_seed","tfc:green_beans_seed","tfc:lentils_seed","tfc:peanuts_seed","tfc:soybean_seed",
 "tfc:barley_seed","tfc:oat_seed","tfc:rye_seed","tfc:maize_seed","tfc:crop_seed",
 "tfc:rice_seed","tfc:beet_seed","tfc:cabbage_seed","tfc:carrot_seed","tfc:garlic_seed",
 "tfc:onion_seed","tfc:potato_seed","tfc:squash_seed","tfc:tomato_seed","tfc:red_bell_pepper_seed",
 "tfc:yellow_bell_pepper_seed","tfc:pumpkin_seed","tfc:melon_seed","tfc:canola_seed","tfc:radish_seed",
 "tfc:alfalfa_seed","tfc:jute_seed","tfc:papyrus_seed","tfc:sugarcane_seed"
]);
const CROP_SEEDS_SEEN_KEY="tfc:crop_seeds_seen";
function recordCropSeedCriteria(player,acquiredItemId=null){
 if(!player||player.typeId!=="minecraft:player")return false;
 const official=new Set(TFC_ALL_CROP_SEED_ITEMS);let seen=new Set();
 try{const raw=player.getDynamicProperty(CROP_SEEDS_SEEN_KEY);if(typeof raw==="string"){const parsed=JSON.parse(raw);if(Array.isArray(parsed))seen=new Set(parsed.filter(id=>official.has(id)));}}catch(error){console.warn("[TFC-Bedrook] crop seed achievement state read failed:",player.id,error);}
 if(official.has(acquiredItemId))seen.add(acquiredItemId);
 const container=inv(player);
 if(container)for(let slot=0;slot<container.size;slot++){const stack=container.getItem(slot);if(stack&&stack.amount>0&&official.has(stack.typeId))seen.add(stack.typeId);}
 let saved=true;
 try{const serialized=JSON.stringify([...seen].sort());if(player.getDynamicProperty(CROP_SEEDS_SEEN_KEY)!==serialized)player.setDynamicProperty(CROP_SEEDS_SEEN_KEY,serialized);}
 catch(error){saved=false;console.warn("[TFC-Bedrook] crop seed achievement state save failed:",player.id,error);}
 if(saved&&TFC_ALL_CROP_SEED_ITEMS.every(id=>seen.has(id)))recordAchievement(player,"world.all_crops");
 return saved;
}
// Official TFC 1.21.x GEMS and ALL_MINERALS, mapped to Bedrock ore item IDs.
const TFC_GEM_ORE_ITEMS=Object.freeze([
 "tfc:ore/amethyst","tfc:ore/diamond","tfc:ore/emerald","tfc:ore/lapis_lazuli","tfc:ore/opal",
 "tfc:ore/pyrite","tfc:ore/ruby","tfc:ore/sapphire","tfc:ore/topaz"
]);
const TFC_ALL_MINERAL_ORE_ITEMS=Object.freeze([
 "tfc:ore/bituminous_coal","tfc:ore/lignite","tfc:ore/graphite","tfc:ore/cinnabar",
 "tfc:ore/cryolite","tfc:ore/saltpeter","tfc:ore/sulfur","tfc:ore/sylvite",
 "tfc:ore/borax","tfc:ore/gypsum","tfc:ore/lapis_lazuli","tfc:ore/halite",
 "tfc:ore/diamond","tfc:ore/emerald","tfc:ore/amethyst","tfc:ore/opal"
]);
// Official TFC 1.21.x generated inventory criteria, expanded to concrete Bedrock item IDs.
const TFC_NICKEL_ORE_ITEMS=Object.freeze([
 "tfc:ore/small_garnierite","tfc:ore/poor_garnierite","tfc:ore/normal_garnierite","tfc:ore/rich_garnierite"
]);
const TFC_IRON_ORE_PIECES=Object.freeze([
 "tfc:ore/small_hematite","tfc:ore/small_limonite","tfc:ore/small_magnetite"
]);
const TFC_ALL_DYES=Object.freeze([
 "minecraft:white_dye","minecraft:orange_dye","minecraft:magenta_dye","minecraft:light_blue_dye",
 "minecraft:yellow_dye","minecraft:lime_dye","minecraft:pink_dye","minecraft:gray_dye",
 "minecraft:light_gray_dye","minecraft:cyan_dye","minecraft:purple_dye","minecraft:blue_dye",
 "minecraft:brown_dye","minecraft:green_dye","minecraft:red_dye","minecraft:black_dye"
]);
const INVENTORY_ADVANCEMENT_RULES=Object.freeze([
 ...ACHIEVEMENTS
  .filter(entry=>entry.visible!==false&&["inventory_changed","multiple_all"].includes(entry.trigger))
  .map(entry=>({id:entry.id,criteria:getInventoryCriterionItems(entry)}))
  .filter(entry=>entry.criteria.length>0),
 {id:"world.all_crops",criteria:TFC_ALL_CROP_SEED_ITEMS},
 {id:"world.gemologist",criteria:TFC_GEM_ORE_ITEMS},
 {id:"world.minerologist",criteria:TFC_ALL_MINERAL_ORE_ITEMS},
 {id:"world.nickel",criteria:TFC_NICKEL_ORE_ITEMS},
 {id:"world.iron",criteria:TFC_IRON_ORE_PIECES},
 {id:"world.artist",criteria:TFC_ALL_DYES},
 {id:"story.bronze_age",criteria:["#tfc:tools/bronze","#tfc:tools/bismuth_bronze","#tfc:tools/black_bronze"]},
 {id:"story.quern",criteria:["tfc:handstone","tfc:quern"]},
 {id:"story.glass_colors",criteria:["minecraft:glass","minecraft:tinted_glass",...["white","orange","magenta","light_blue","yellow","lime","pink","gray","light_gray","cyan","purple","blue","brown","green","red","black"].map(color=>"minecraft:"+color+"_stained_glass")]},
 {id:"story.glassworking_tools",criteria:["tfc:paddle","tfc:jacks","tfc:wool_cloth","tfc:gem_saw"]},
 {id:"story.lens",criteria:["minecraft:compass","minecraft:daylight_detector","minecraft:spyglass"]},
 {id:"world.coal",criteria:["tfc:ore/lignite","tfc:ore/bituminous_coal"]}
]);

const TFC_OFFICIAL_BIOMES_1_21=Object.freeze([ "badlands", "canyons", "low_canyons", "plains", "plateau", "plateau_wide", "hills", "rolling_hills", "highlands", "lake", "lowlands", "salt_marsh", "mountains", "volcanic_mountains", "old_mountains", "oceanic_mountains", "volcanic_oceanic_mountains", "ocean", "ocean_reef", "deep_ocean", "deep_ocean_trench", "river", "guano_island", "shore", "tidal_flats", "sea_stacks", "terrace_upper", "terrace_lower", "setback_cliffs", "coastal_dunes", "rocky_shores", "embayments", "salt_flats", "mud_flats", "dune_sea", "grassy_dunes", "whorled_canyons", "stair_step_canyons", "mesas", "buttes", "hoodoos", "rocky_plateau", "tower_karst_plains", "burren_plains", "shilin_plains", "doline_plains", "cenote_plains", "tower_karst_canyons", "doline_canyons", "cenote_canyons", "shilin_canyons", "tower_karst_hills", "shilin_hills", "doline_hills", "cenote_hills", "tower_karst_highlands", "burren_badlands_tall", "shilin_highlands", "doline_highlands", "cenote_highlands", "extreme_doline_plateau", "burren_plateau", "shilin_plateau", "doline_plateau", "cenote_plateau", "tower_karst_lake", "tower_karst_bay", "extreme_doline_mountains", "burren_badlands", "doline_rolling_hills", "cenote_rolling_hills", "burren_roche_moutonee", "active_shield_volcano", "dormant_shield_volcano", "extinct_shield_volcano", "ancient_shield_volcano", "sunken_shield_volcano", "shield_volcano_shore", "old_shield_volcano_shore", "mountain_lake", "volcanic_mountain_lake", "old_mountain_lake", "oceanic_mountain_lake", "volcanic_oceanic_mountain_lake", "plateau_lake", "ice_sheet", "ice_sheet_mountains", "ice_sheet_oceanic_mountains", "ice_sheet_shield_volcano", "ice_sheet_tuyas", "subglacial_lake", "ice_sheet_edge", "ice_sheet_tuyas_edge", "ice_sheet_mountains_edge", "ice_sheet_oceanic_mountains_edge", "meltwater_lake", "ice_sheet_oceanic", "ice_sheet_shore", "glaciated_shield_volcano", "glaciated_mountains", "glaciated_oceanic_mountains", "glacially_carved_mountains", "glacially_carved_oceanic_mountains", "drumlins", "tuyas", "knob_and_kettle", "patterned_ground", "inverted_patterned_ground", "stone_circles", "oceanic_volcanic_arc", "ocean_ridge", "rift_valley", "rift_lake", "collisional_mountains", "volcanic_island", "volcanic_mountain_islands", "ice_sheet_volcanic_mountains", "glaciated_volcanic_mountains", "glacially_carved_volcanic_mountains", "ice_sheet_volcanic_oceanic_mountains", "glaciated_volcanic_oceanic_mountains", "glacially_carved_volcanic_oceanic_mountains", "ocean_atolls", "deep_ocean_atolls", "river_valley"]);
const TFC_VOLCANIC_BIOMES_1_21=Object.freeze(["volcanic_mountains","volcanic_oceanic_mountains","volcanic_mountain_lake","volcanic_oceanic_mountain_lake","oceanic_volcanic_arc","volcanic_island","volcanic_mountain_islands","ice_sheet_volcanic_mountains","glaciated_volcanic_mountains","glacially_carved_volcanic_mountains","ice_sheet_volcanic_oceanic_mountains","glaciated_volcanic_oceanic_mountains","glacially_carved_volcanic_oceanic_mountains"]);
const VISITED_BIOMES_KEY="tfc:visited_biomes";
const GLOBE_TROTTER_KEY="tfc:globe_trotter_extremes";
function recordBiomeAdvancements(player){
 if(!player||player.typeId!=="minecraft:player")return;
 const z=Number(player.location?.z);
 if(Number.isFinite(z)){
  let extremes=[];
  try{const raw=player.getDynamicProperty(GLOBE_TROTTER_KEY);if(typeof raw==="string"){const parsed=JSON.parse(raw);if(Array.isArray(parsed))extremes=parsed.filter(value=>value==="positive"||value==="negative");}}catch{}
  const next=[...new Set([...extremes,...(z>=9999?["positive"]:[]),...(z<=-9999?["negative"]:[])])];
  if(next.length!==extremes.length){
   try{player.setDynamicProperty(GLOBE_TROTTER_KEY,JSON.stringify(next));}
   catch(error){console.warn("[TFC-Bedrook] globe-trotter state save failed:",player.id,error);return;}
  }
  if(next.includes("positive")&&next.includes("negative"))recordAchievement(player,"world.globe_trotter");
 }
 let biomeId="";
 try{biomeId=String(player.dimension.getBiome({x:Math.floor(player.location.x),y:Math.floor(player.location.y),z:Math.floor(player.location.z)}).id??"").toLowerCase();}catch{return;}
 const biomeName=biomeId.includes(":")?biomeId.slice(biomeId.lastIndexOf(":")+1):biomeId;
 if(biomeName==="ocean_reef")recordAchievement(player,"world.coral_reef");
 if(biomeName==="deep_ocean_trench")recordAchievement(player,"world.trench");
 if(!TFC_OFFICIAL_BIOMES_1_21.includes(biomeName))return;
 let visited=[];
 try{const raw=player.getDynamicProperty(VISITED_BIOMES_KEY);if(typeof raw==="string"){const parsed=JSON.parse(raw);if(Array.isArray(parsed))visited=parsed.filter(id=>TFC_OFFICIAL_BIOMES_1_21.includes(id));}}catch{}
 if(visited.includes(biomeName))return;
 visited.push(biomeName);
 try{player.setDynamicProperty(VISITED_BIOMES_KEY,JSON.stringify(visited));}
 catch(error){console.warn("[TFC-Bedrook] visited biome state save failed:",player.id,error);return;}
 if(visited.length===TFC_OFFICIAL_BIOMES_1_21.length)recordAchievement(player,"world.adventuring_time");
 if(TFC_VOLCANIC_BIOMES_1_21.every(id=>visited.includes(id)))recordAchievement(player,"world.volcano");
}

function recordInventoryAdvancements(player){
 if(!player||player.typeId!=="minecraft:player")return;
 recordCropSeedCriteria(player);
 const container=inv(player);if(!container)return;
 for(const entry of INVENTORY_ADVANCEMENT_RULES){
  if(entry.criteria.every(criterion=>inventoryHasCriterion(container,criterion)))recordAchievement(player,entry.id);
 }
}
const TRACKED_FOOD_CONTAINERS_KEY="tfc:tracked_food_containers";
const trackedFoodContainers=new Map();
let trackedFoodContainersDirty=false;
let trackedFoodContainerCursor=0;
const containerInteractionLocks=new Map();
const cropInteractionLocks=new Map();
async function runContainerInteraction(key,player,action){
 if(containerInteractionLocks.has(key)){player?.sendMessage?.("§e別のプレイヤーがこの容器を操作中です。少し待ってから再試行してください。");return;}
 const token={playerId:player?.id??"unknown"};containerInteractionLocks.set(key,token);
 try{return await action();}
 finally{if(containerInteractionLocks.get(key)===token)containerInteractionLocks.delete(key);}
}
// TFC food decay_modifier values are normalized against this pack's existing 0.11 fruit baseline; higher source modifiers decay more slowly.
const FOOD_DECAY_PROFILES={"tfc:raw_meat":0.16,"tfc:cooked_meat":0.12,"tfc:shellfish":0.022,"tfc:salted_meat":0.056,"tfc:smoked_meat":0.032,"tfc:grain":0.025,"tfc:maize":0.025,"tfc:potato":0.1,"tfc:vegetable":0.1,"tfc:fruit":0.11,"tfc:food/blackberry":0.02245,"tfc:food/blueberry":0.02245,"tfc:food/bunchberry":0.02245,"tfc:food/cloudberry":0.02245,"tfc:food/cranberry":0.06111,"tfc:food/elderberry":0.02245,"tfc:food/gooseberry":0.02245,"tfc:food/raspberry":0.02245,"tfc:food/snowberry":0.02245,"tfc:food/strawberry":0.02245,"tfc:food/wintergreen_berry":0.02245,"tfc:food/banana":0.055,"tfc:food/cherry":0.0275,"tfc:food/green_apple":0.044,"tfc:food/lemon":0.055,"tfc:food/olive":0.06875,"tfc:food/orange":0.05,"tfc:food/peach":0.03929,"tfc:food/plum":0.03929,"tfc:food/red_apple":0.06471,"tfc:milk_bottle":0.18,"tfc:cheese":0.06,"tfc:dried_meat":0.032,"tfc:dried_fruit":0.00449,"tfc:dried_vegetables":0.02,"tfc:bread":0.05,"tfc:barley":0.025,"tfc:oat":0.025,"tfc:rye":0.025,"tfc:beet":0.1,"tfc:cabbage":0.1,"tfc:carrot":0.1,"tfc:garlic":0.1,"tfc:onion":0.1,"tfc:squash":0.1,"tfc:lentils":0.08,"tfc:soybean":0.08,"tfc:peanuts":0.08,"tfc:rice":0.025,"tfc:cassava":0.1,"tfc:green_beans":0.1,"tfc:pumpkin":0.1,"tfc:melon":0.11,"tfc:tomato":0.1,"tfc:green_bell_pepper":0.1,"tfc:red_bell_pepper":0.1,"tfc:yellow_bell_pepper":0.1,"tfc:radish":0.1,"tfc:spoiled_food":0};
const ITEM_TEMPERATURE_KEY="tfc:temperature_c",ITEM_HEAT_TICK_KEY="tfc:heat_updated_tick";
function createOutputStack(id,amount=1,freshness=undefined){
 const stack=new ItemStack(id,amount);
 const profile=HEATED_METAL_PROFILES[id];
 if(profile)stack.setDynamicProperties({[ITEM_TEMPERATURE_KEY]:profile.initialTemperatureC,[ITEM_HEAT_TICK_KEY]:system.currentTick});
 if(FOOD_DECAY_PROFILES[id]!==undefined&&Number.isFinite(freshness))stack.setLore(writeStackFreshness([],freshness,system.currentTick));
 return stack;
}
function tickMetalHeat(player,nowTick){
 const container=inv(player);if(!container)return;
 for(let i=0;i<container.size;i++){
  const stack=container.getItem(i),profile=HEATED_METAL_PROFILES[stack?.typeId];if(!stack||!profile)continue;
  const rawTemperature=stack.getDynamicProperty(ITEM_TEMPERATURE_KEY),rawTick=stack.getDynamicProperty(ITEM_HEAT_TICK_KEY);
  const current=Number.isFinite(Number(rawTemperature))?Number(rawTemperature):20;
  const last=Number.isFinite(Number(rawTick))?Number(rawTick):nowTick;
  const elapsed=nowTick>=last?nowTick-last:0;
  const next=coolItemTemperature(current,profile,elapsed);
  if(next!==current||last!==nowTick||rawTemperature===undefined){stack.setDynamicProperties({[ITEM_TEMPERATURE_KEY]:next,[ITEM_HEAT_TICK_KEY]:nowTick});container.setItem(i,stack);}
 }
}
const ITEM_LABELS={"tfc:raw_meat":"生肉","tfc:cooked_meat":"焼いた肉","tfc:clay_vessel":"未焼成土器","tfc:fired_vessel":"焼成土器","tfc:unfired_ingot_mold":"未焼成鋳型","tfc:fired_ingot_mold":"焼成鋳型","tfc:copper_ore":"銅鉱石","tfc:heated_copper_ingot":"加熱銅インゴット","tfc:copper_ingot":"銅インゴット","tfc:tin_ore":"錫鉱石","tfc:heated_tin_ingot":"加熱錫インゴット","tfc:tin_ingot":"錫インゴット","tfc:heated_bronze_ingot":"加熱青銅インゴット","tfc:bronze_ingot":"青銅インゴット","tfc:fruit":"果物","tfc:food/blackberry":"ブラックベリー","tfc:food/blueberry":"ブルーベリー","tfc:food/bunchberry":"ゴゼンタチバナの実","tfc:food/cloudberry":"クラウドベリー","tfc:food/cranberry":"クランベリー","tfc:food/elderberry":"エルダーベリー","tfc:food/gooseberry":"グーズベリー","tfc:food/raspberry":"ラズベリー","tfc:food/snowberry":"スノーベリー","tfc:food/strawberry":"イチゴ","tfc:food/wintergreen_berry":"ウィンターグリーンベリー","tfc:food/banana":"バナナ","tfc:food/cherry":"サクランボ","tfc:food/green_apple":"青リンゴ","tfc:food/lemon":"レモン","tfc:food/olive":"オリーブ","tfc:food/orange":"オレンジ","tfc:food/peach":"モモ","tfc:food/plum":"スモモ","tfc:food/red_apple":"リンゴ","tfc:vegetable":"野菜","tfc:dried_meat":"干し肉","tfc:dried_fruit":"干し果物","tfc:dried_vegetables":"干し野菜","tfc:food/dried_kelp":"乾燥ケルプ","tfc:food/dried_seaweed":"乾燥海藻","tfc:salted_meat":"塩漬け肉","tfc:smoked_meat":"燻製肉","tfc:salt":"塩","tfc:brine_vessel":"ブライン入り土器","tfc:salt_water_vessel":"海水入り土器","tfc:vinegar_vessel":"酢入り土器","tfc:curdled_milk_vessel":"凝乳入り土器","tfc:cheese":"チーズ","tfc:small_raw_hide":"小型生皮","tfc:small_soaked_hide":"小型浸漬皮","tfc:small_scraped_hide":"小型削り皮","tfc:small_prepared_hide":"小型下処理済み皮","tfc:medium_raw_hide":"中型生皮","tfc:medium_soaked_hide":"中型浸漬皮","tfc:medium_scraped_hide":"中型削り皮","tfc:medium_prepared_hide":"中型下処理済み皮","tfc:large_raw_hide":"大型生皮","tfc:large_soaked_hide":"大型浸漬皮","tfc:large_scraped_hide":"大型削り皮","tfc:large_prepared_hide":"大型下処理済み皮","minecraft:leather":"革","tfc:soaked_papyrus_strip":"浸漬パピルス片","tfc:barrel":"樽","tfc:unfired_crucible":"未焼成るつぼ","tfc:fired_crucible":"焼成済みるつぼ","tfc:tin_sheet":"錫板","tfc:smokehouse":"燻製設備","tfc:compost":"堆肥","tfc:rotten_compost":"腐敗堆肥","minecraft:oak_leaves":"落ち葉","tfc:barley":"大麦","tfc:oat":"オーツ麦","tfc:rye":"ライ麦","tfc:beet":"ビーツ","tfc:cabbage":"キャベツ","tfc:carrot":"ニンジン","tfc:garlic":"ニンニク","tfc:onion":"タマネギ","tfc:squash":"カボチャ","tfc:lentils":"レンズ豆","tfc:soybean":"大豆","tfc:peanuts":"落花生","tfc:quern":"石臼","tfc:handstone":"上臼石","tfc:flour":"小麦粉","tfc:dough":"生地","tfc:bread":"パン","tfc:large_vessel":"大型食品壺","tfc:unfired_large_vessel":"未焼成大型食品壺","tfc:small_vessel":"小型食品壺","tfc:unfired_small_vessel":"未焼成小型食品壺","tfc:jute":"ジュート","tfc:jute_fiber":"ジュート繊維","tfc:sugarcane":"サトウキビ","minecraft:sugar":"砂糖"};
const WILD_SEED_DROPS=Object.freeze({
 "minecraft:seagrass":["tfc:rice_seed","tfc:papyrus_seed","tfc:sugarcane_seed"],
 "minecraft:dead_bush":["tfc:cassava_seed"],
 "minecraft:short_grass":["tfc:barley_seed","tfc:oat_seed","tfc:rye_seed","tfc:lentils_seed","tfc:soybean_seed","tfc:peanuts_seed","tfc:cassava_seed","tfc:alfalfa_seed","tfc:canola_seed","tfc:radish_seed","tfc:jute_seed"],
 "minecraft:tall_grass":["tfc:barley_seed","tfc:oat_seed","tfc:rye_seed","tfc:lentils_seed","tfc:soybean_seed","tfc:peanuts_seed","tfc:cassava_seed","tfc:alfalfa_seed","tfc:canola_seed","tfc:radish_seed","tfc:jute_seed"],
 "minecraft:fern":["tfc:beet_seed","tfc:cabbage_seed","tfc:carrot_seed","tfc:garlic_seed","tfc:onion_seed","tfc:squash_seed","tfc:green_beans_seed","tfc:pumpkin_seed","tfc:melon_seed","tfc:tomato_seed","tfc:red_bell_pepper_seed","tfc:yellow_bell_pepper_seed"],
 "minecraft:large_fern":["tfc:beet_seed","tfc:cabbage_seed","tfc:carrot_seed","tfc:garlic_seed","tfc:onion_seed","tfc:squash_seed","tfc:green_beans_seed","tfc:pumpkin_seed","tfc:melon_seed","tfc:tomato_seed","tfc:red_bell_pepper_seed","tfc:yellow_bell_pepper_seed"],
 "minecraft:tall_seagrass":["tfc:rice_seed","tfc:sugarcane_seed","tfc:papyrus_seed"]
});
const FERTILIZER_PROFILES=Object.freeze({
 "minecraft:bone_meal":{name:"骨粉",nutrients:{phosphorus:10}},
 "tfc:compost":{name:"堆肥",nutrients:{nitrogen:20,potassium:20}},
 "tfc:wood_ash":{name:"木灰",nutrients:{phosphorus:10,potassium:20}},
 "tfc:powder/saltpeter":{name:"硝石粉末",nutrients:{nitrogen:10,potassium:40}},
 "tfc:powder/sylvite":{name:"シルバイト粉末",nutrients:{potassium:50}},
 "tfc:groundcover/guano":{name:"グアノ",nutrients:{nitrogen:40,phosphorus:50,potassium:10}},
 "tfc:shellfish":{name:"貝類",nutrients:{phosphorus:15}}
});
for(const profile of Object.values(FERTILIZER_PROFILES)){
 Object.freeze(profile.nutrients);
 Object.freeze(profile);
}
const WEATHER_HISTORY_KEY="tfc:soil_weather_history";
let WEATHER_HISTORY_LEDGER=createWeatherHistoryLedger();
let WEATHER_HISTORY_STORAGE_BLOCKED=false;
const WEATHER_DIMENSIONS=Object.freeze(["overworld","nether","the_end"]);
function currentWorldGameTick(){return world.getDay()*24000+world.getTimeOfDay();}
function persistWeatherHistoryLedger(ledger){
 try{
  const serialized=serializeWeatherHistoryLedger(ledger);
  world.setDynamicProperty(WEATHER_HISTORY_KEY,serialized);
  WEATHER_HISTORY_LEDGER=ledger;
  return true;
 }catch(error){console.warn("[TFC-Bedrook] weather history persistence deferred:",error);return false;}
}
function loadWeatherHistoryLedger(){
 let raw;
 try{raw=world.getDynamicProperty(WEATHER_HISTORY_KEY);}
 catch(error){WEATHER_HISTORY_STORAGE_BLOCKED=true;console.warn("[TFC-Bedrook] weather history load deferred:",error);return;}
 if(raw===undefined)WEATHER_HISTORY_LEDGER=createWeatherHistoryLedger();
 else if(typeof raw==="string"){
  try{WEATHER_HISTORY_LEDGER=deserializeWeatherHistoryLedger(raw);}
  catch(error){WEATHER_HISTORY_STORAGE_BLOCKED=true;console.warn("[TFC-Bedrook] invalid weather history preserved:",error);return;}
 }else{WEATHER_HISTORY_STORAGE_BLOCKED=true;console.warn("[TFC-Bedrook] weather history has an unexpected stored type; preserving it");return;}
 let seeded=false;
 const tick=currentWorldGameTick();
 for(const dimensionId of WEATHER_DIMENSIONS){
  if(WEATHER_HISTORY_LEDGER.streams[dimensionId])continue;
  try{
   const dimension=world.getDimension(dimensionId);
   if(typeof dimension.getWeather!=="function")continue;
   WEATHER_HISTORY_LEDGER=seedWeatherStream(WEATHER_HISTORY_LEDGER,dimensionId,tick,dimension.getWeather());
   seeded=true;
  }catch(error){console.warn("[TFC-Bedrook] initial weather unavailable; history remains unknown:",dimensionId,error);}
 }
 if(seeded)persistWeatherHistoryLedger(WEATHER_HISTORY_LEDGER);
}
function recordWeatherHistoryChange(dimensionId,weatherValue){
 const key=normalizeDimensionId(dimensionId);
 if(!WEATHER_DIMENSIONS.includes(key))return;
 try{
  const next=recordWeatherTransition(WEATHER_HISTORY_LEDGER,key,currentWorldGameTick(),weatherValue);
  WEATHER_HISTORY_LEDGER=next;
  if(!WEATHER_HISTORY_STORAGE_BLOCKED)persistWeatherHistoryLedger(next);
 }catch(error){console.warn("[TFC-Bedrook] weather transition recording deferred:",key,error);}
}
const ANIMAL_PROFILES={
 "tfc:deer":{speciesId:"deer",displayName:"シカ",adultAgeDays:30,requiredFamiliarity:30,breedingCooldownDays:1,gestationDays:210,customBreeding:true,feedItems:["minecraft:wheat","minecraft:wheat_seeds"],grazeBlocks:["minecraft:grass_block","minecraft:short_grass","minecraft:tall_grass"],kind:"terrestrial",domestic:false},
 "minecraft:cow":{adultAgeDays:OFFICIAL_LIVESTOCK_LIFECYCLE.cow.adultAgeDays,speciesId:"cow",displayName:"ウシ",gestationDays:OFFICIAL_LIVESTOCK_LIFECYCLE.cow.gestationDays,childCount:OFFICIAL_LIVESTOCK_LIFECYCLE.cow.childCount,maxUses:OFFICIAL_LIVESTOCK_LIFECYCLE.cow.maxUses,productCooldownDays:OFFICIAL_LIVESTOCK_LIFECYCLE.cow.productCooldownDays,productFamiliarityMin:15,familiarityCap:35,requiredFamiliarity:30,customBreeding:true,dairy:true,feedItems:["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize"],grazeBlocks:["minecraft:grass_block"],kind:"terrestrial",domestic:true},
 "minecraft:sheep":{adultAgeDays:OFFICIAL_LIVESTOCK_LIFECYCLE.sheep.adultAgeDays,speciesId:"sheep",displayName:"ヒツジ",gestationDays:OFFICIAL_LIVESTOCK_LIFECYCLE.sheep.gestationDays,childCount:OFFICIAL_LIVESTOCK_LIFECYCLE.sheep.childCount,maxUses:OFFICIAL_LIVESTOCK_LIFECYCLE.sheep.maxUses,productCooldownDays:OFFICIAL_LIVESTOCK_LIFECYCLE.sheep.productCooldownDays,productFamiliarityMin:15,familiarityCap:35,requiredFamiliarity:30,customBreeding:true,wooly:true,feedItems:["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize"],grazeBlocks:["minecraft:grass_block"],kind:"terrestrial",domestic:true},
 "tfc:chicken":{adultAgeDays:OFFICIAL_LIVESTOCK_LIFECYCLE.chicken.adultAgeDays,speciesId:"chicken",displayName:"ニワトリ",maxUses:OFFICIAL_LIVESTOCK_LIFECYCLE.chicken.maxUses,productCooldownDays:OFFICIAL_LIVESTOCK_LIFECYCLE.chicken.eggLayCooldownDays,eggSpecies:"chicken",eggLayCooldownDays:OFFICIAL_LIVESTOCK_LIFECYCLE.chicken.eggLayCooldownDays,productFamiliarityMin:15,familiarityCap:35,hatchDays:OFFICIAL_LIVESTOCK_LIFECYCLE.chicken.hatchDays,requiredFamiliarity:30,customBreeding:false,feedItems:["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","minecraft:apple","minecraft:sweet_berries","tfc:fruit","tfc:dried_fruit","minecraft:carrot","minecraft:potato","minecraft:beetroot","tfc:vegetable","tfc:dried_vegetables","minecraft:wheat_seeds","minecraft:beetroot_seeds","minecraft:melon_seeds","minecraft:pumpkin_seeds","minecraft:bread","tfc:bread"],grazeBlocks:[],kind:"terrestrial",domestic:true},
 "minecraft:pig":{speciesId:"pig",displayName:"ブタ",adultAgeDays:OFFICIAL_LIVESTOCK_LIFECYCLE.pig.adultAgeDays,gestationDays:OFFICIAL_LIVESTOCK_LIFECYCLE.pig.gestationDays,childCount:OFFICIAL_LIVESTOCK_LIFECYCLE.pig.childCount,childCountMin:OFFICIAL_LIVESTOCK_LIFECYCLE.pig.childCountMin,childCountMax:OFFICIAL_LIVESTOCK_LIFECYCLE.pig.childCountMax,maxUses:OFFICIAL_LIVESTOCK_LIFECYCLE.pig.maxUses,familiarityCap:35,requiredFamiliarity:30,customBreeding:true,feedItems:["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","minecraft:apple","minecraft:sweet_berries","tfc:fruit","tfc:dried_fruit","minecraft:carrot","minecraft:potato","minecraft:beetroot","tfc:vegetable","tfc:dried_vegetables","minecraft:bread","tfc:bread","minecraft:beef","minecraft:porkchop","minecraft:chicken","minecraft:mutton","minecraft:cod","minecraft:salmon"],grazeBlocks:[],kind:"terrestrial",domestic:true},
 "minecraft:goat":{speciesId:"goat",displayName:"ヤギ",adultAgeDays:OFFICIAL_LIVESTOCK_LIFECYCLE.goat.adultAgeDays,gestationDays:OFFICIAL_LIVESTOCK_LIFECYCLE.goat.gestationDays,childCount:OFFICIAL_LIVESTOCK_LIFECYCLE.goat.childCount,maxUses:OFFICIAL_LIVESTOCK_LIFECYCLE.goat.maxUses,productCooldownDays:OFFICIAL_LIVESTOCK_LIFECYCLE.goat.productCooldownDays,productFamiliarityMin:15,familiarityCap:35,requiredFamiliarity:30,customBreeding:true,dairy:true,feedItems:["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","minecraft:apple","minecraft:sweet_berries","tfc:fruit","tfc:dried_fruit","minecraft:carrot","minecraft:potato","minecraft:beetroot","tfc:vegetable","tfc:dried_vegetables"],grazeBlocks:["minecraft:grass_block"],kind:"terrestrial",domestic:true},
 "minecraft:horse":{speciesId:"horse",displayName:"ウマ",adultAgeDays:OFFICIAL_LIVESTOCK_LIFECYCLE.horse.adultAgeDays,gestationDays:OFFICIAL_LIVESTOCK_LIFECYCLE.horse.gestationDays,childCount:OFFICIAL_LIVESTOCK_LIFECYCLE.horse.childCount,maxUses:OFFICIAL_LIVESTOCK_LIFECYCLE.horse.maxUses,familiarityCap:35,requiredFamiliarity:30,customBreeding:true,feedItems:["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","minecraft:apple","minecraft:sweet_berries","tfc:fruit","tfc:dried_fruit"],grazeBlocks:["minecraft:grass_block"],kind:"terrestrial",domestic:true},
 "minecraft:donkey":{speciesId:"donkey",displayName:"ロバ",adultAgeDays:OFFICIAL_LIVESTOCK_LIFECYCLE.donkey.adultAgeDays,gestationDays:OFFICIAL_LIVESTOCK_LIFECYCLE.donkey.gestationDays,childCount:OFFICIAL_LIVESTOCK_LIFECYCLE.donkey.childCount,maxUses:OFFICIAL_LIVESTOCK_LIFECYCLE.donkey.maxUses,familiarityCap:35,requiredFamiliarity:30,customBreeding:true,feedItems:["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","minecraft:apple","minecraft:sweet_berries","tfc:fruit","tfc:dried_fruit"],grazeBlocks:["minecraft:grass_block"],kind:"terrestrial",domestic:true},
 "minecraft:mule":{speciesId:"mule",displayName:"ラバ",adultAgeDays:OFFICIAL_LIVESTOCK_LIFECYCLE.mule.adultAgeDays,fixedSex:"male",maxUses:OFFICIAL_LIVESTOCK_LIFECYCLE.mule.maxUses,familiarityCap:35,requiredFamiliarity:30,customBreeding:false,feedItems:["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","minecraft:apple","minecraft:sweet_berries","tfc:fruit","tfc:dried_fruit"],grazeBlocks:["minecraft:grass_block"],kind:"terrestrial",domestic:true},
 "minecraft:rabbit":{speciesId:"rabbit",displayName:"ウサギ",adultAgeDays:OFFICIAL_LIVESTOCK_LIFECYCLE.rabbit.adultAgeDays,gestationDays:OFFICIAL_LIVESTOCK_LIFECYCLE.rabbit.gestationDays,childCount:OFFICIAL_LIVESTOCK_LIFECYCLE.rabbit.childCount,maxUses:OFFICIAL_LIVESTOCK_LIFECYCLE.rabbit.maxUses,familiarityCap:35,requiredFamiliarity:30,customBreeding:true,feedItems:["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","minecraft:carrot","minecraft:potato","minecraft:beetroot","tfc:vegetable","tfc:dried_vegetables"],grazeBlocks:[],kind:"terrestrial",domestic:false},
 "minecraft:wolf":{speciesId:"wolf",displayName:"オオカミ",adultAgeDays:null,requiredFamiliarity:20,customBreeding:false,feedItems:["minecraft:beef","minecraft:porkchop","minecraft:chicken","minecraft:mutton","minecraft:rabbit"],grazeBlocks:[],kind:"terrestrial",domestic:false},
 "minecraft:fox":{speciesId:"fox",displayName:"キツネ",adultAgeDays:null,requiredFamiliarity:10,customBreeding:false,feedItems:["minecraft:sweet_berries","minecraft:glow_berries"],grazeBlocks:[],kind:"terrestrial",domestic:false},
 "minecraft:polar_bear":{speciesId:"polar_bear",displayName:"ホッキョクグマ",adultAgeDays:null,requiredFamiliarity:0,customBreeding:false,feedItems:["minecraft:cod","minecraft:salmon"],grazeBlocks:[],kind:"terrestrial",domestic:false},
 "minecraft:panda":{speciesId:"panda",displayName:"パンダ",adultAgeDays:null,requiredFamiliarity:10,customBreeding:false,feedItems:["minecraft:bamboo"],grazeBlocks:[],kind:"terrestrial",domestic:false},
 "minecraft:ocelot":{speciesId:"ocelot",displayName:"ヤマネコ",adultAgeDays:null,requiredFamiliarity:10,customBreeding:false,feedItems:["minecraft:cod","minecraft:salmon"],grazeBlocks:[],kind:"terrestrial",domestic:false},
 "minecraft:dolphin":{speciesId:"dolphin",displayName:"イルカ",adultAgeDays:null,requiredFamiliarity:0,customBreeding:false,feedItems:["minecraft:cod","minecraft:salmon"],grazeBlocks:[],kind:"aquatic",domestic:false},
 "minecraft:cod":{speciesId:"cod",displayName:"タラ",adultAgeDays:null,requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0},
 "minecraft:salmon":{speciesId:"salmon",displayName:"サケ",adultAgeDays:null,requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0},
 "tfc:salmon":{speciesId:"salmon",displayName:"サケ",adultAgeDays:null,requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0},
 "minecraft:tropicalfish":{speciesId:"tropical_fish",displayName:"熱帯魚",adultAgeDays:null,requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0},
 "minecraft:pufferfish":{speciesId:"pufferfish",displayName:"フグ",adultAgeDays:null,requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0},
 "minecraft:turtle":{speciesId:"turtle",displayName:"ウミガメ",adultAgeDays:null,requiredFamiliarity:0,customBreeding:false,feedItems:["tfc:food/dried_kelp","tfc:food/dried_seaweed"],grazeBlocks:[],kind:"aquatic",domestic:false},
 "minecraft:frog":{speciesId:"frog",displayName:"カエル",adultAgeDays:null,requiredFamiliarity:0,customBreeding:false,feedItems:["minecraft:cod","minecraft:salmon","minecraft:spider_eye"],grazeBlocks:[],kind:"amphibian",domestic:false},
 "minecraft:squid":{speciesId:"squid",displayName:"イカ",adultAgeDays:null,requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0},
 "tfc:alpaca":{"speciesId":"alpaca","displayName":"アルパカ","adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE.alpaca.adultAgeDays,"gestationDays":OFFICIAL_LIVESTOCK_LIFECYCLE.alpaca.gestationDays,"childCount":OFFICIAL_LIVESTOCK_LIFECYCLE.alpaca.childCount,"maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE.alpaca.maxUses,"productCooldownDays":OFFICIAL_LIVESTOCK_LIFECYCLE.alpaca.productCooldownDays,"productFamiliarityMin":15,"familiarityCap":35,"requiredFamiliarity":30,"customBreeding":true,"wooly":true,"feedItems":["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","minecraft:apple","minecraft:sweet_berries","tfc:fruit","tfc:dried_fruit"],"grazeBlocks":["minecraft:grass_block"],"kind":"terrestrial","domestic":true,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"livestock"},
 "tfc:black_bear":{"speciesId":"black_bear","displayName":"クロクマ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:beef","minecraft:porkchop","minecraft:sweet_berries"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"predator"},
 "tfc:bluegill":{"speciesId":"bluegill","displayName":"ブルーギル","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":[],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:boar":{"speciesId":"boar","displayName":"イノシシ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:carrot","minecraft:potato","minecraft:beetroot"],"grazeBlocks":["minecraft:grass_block"],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"wild"},
 "tfc:bongo":{"speciesId":"bongo","displayName":"ボンゴ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:wheat"],"grazeBlocks":["minecraft:grass_block"],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"wild"},
 "tfc:caribou":{"speciesId":"caribou","displayName":"カリブー","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:wheat"],"grazeBlocks":["minecraft:grass_block"],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"wild"},
 "tfc:cougar":{"speciesId":"cougar","displayName":"ピューマ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:beef","minecraft:porkchop","minecraft:mutton"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"predator"},
 "tfc:crappie":{"speciesId":"crappie","displayName":"クラッピー","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":[],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:crayfish":{"speciesId":"crayfish","displayName":"ザリガニ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:cod"],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:crocodile":{"speciesId":"crocodile","displayName":"ワニ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:cod","minecraft:salmon"],"grazeBlocks":[],"kind":"amphibian","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"predator"},
 "tfc:direwolf":{"speciesId":"direwolf","displayName":"ダイアウルフ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:beef","minecraft:porkchop","minecraft:chicken","minecraft:mutton"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"predator"},
 "tfc:duck":{"speciesId":"duck","displayName":"アヒル","adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE.duck.adultAgeDays,"eggSpecies":"duck","eggLayCooldownDays":OFFICIAL_LIVESTOCK_LIFECYCLE.duck.eggLayCooldownDays,"maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE.duck.maxUses,"productFamiliarityMin":15,"familiarityCap":35,hatchDays:OFFICIAL_LIVESTOCK_LIFECYCLE.duck.hatchDays,"requiredFamiliarity":30,"customBreeding":false,"feedItems":["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","minecraft:apple","minecraft:sweet_berries","tfc:fruit","tfc:dried_fruit","minecraft:carrot","minecraft:potato","minecraft:beetroot","tfc:vegetable","tfc:dried_vegetables","minecraft:wheat_seeds","minecraft:beetroot_seeds","minecraft:melon_seeds","minecraft:pumpkin_seeds","minecraft:bread","tfc:bread"],"grazeBlocks":[],"kind":"terrestrial","domestic":true,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"bird"},
 "tfc:gazelle":{"speciesId":"gazelle","displayName":"ガゼル","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:wheat"],"grazeBlocks":["minecraft:grass_block"],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"wild"},
 "tfc:grizzly_bear":{"speciesId":"grizzly_bear","displayName":"ハイイログマ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:beef","minecraft:porkchop","minecraft:sweet_berries"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"predator"},
 "tfc:grouse":{"speciesId":"grouse","displayName":"ライチョウ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:wheat_seeds"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"bird"},
 "tfc:horseshoe_crab":{"speciesId":"horseshoe_crab","displayName":"カブトガニ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:cod"],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:hyena":{"speciesId":"hyena","displayName":"ハイエナ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:beef","minecraft:porkchop","minecraft:mutton"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"predator"},
 "tfc:isopod":{"speciesId":"isopod","displayName":"ワラジムシ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":[],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:jellyfish":{"speciesId":"jellyfish","displayName":"クラゲ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":[],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:lake_trout":{"speciesId":"lake_trout","displayName":"レイクトラウト","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":[],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:largemouth_bass":{"speciesId":"largemouth_bass","displayName":"オオクチバス","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":[],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:lion":{"speciesId":"lion","displayName":"ライオン","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:beef","minecraft:porkchop","minecraft:mutton"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"predator"},
 "tfc:lobster":{"speciesId":"lobster","displayName":"ロブスター","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:cod"],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:manatee":{"speciesId":"manatee","displayName":"マナティー","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":[],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:moose":{"speciesId":"moose","displayName":"ヘラジカ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:wheat"],"grazeBlocks":["minecraft:grass_block"],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"wild"},
 "tfc:musk_ox":{"speciesId":"musk_ox","displayName":"ジャコウウシ","adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE.musk_ox.adultAgeDays,"gestationDays":OFFICIAL_LIVESTOCK_LIFECYCLE.musk_ox.gestationDays,"childCount":OFFICIAL_LIVESTOCK_LIFECYCLE.musk_ox.childCount,"maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE.musk_ox.maxUses,"productCooldownDays":OFFICIAL_LIVESTOCK_LIFECYCLE.musk_ox.productCooldownDays,"productFamiliarityMin":15,"familiarityCap":35,"requiredFamiliarity":30,"customBreeding":true,"wooly":true,"feedItems":["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize"],"grazeBlocks":["minecraft:grass_block"],"kind":"terrestrial","domestic":true,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"livestock"},
 "tfc:octopoteuthis":{"speciesId":"octopoteuthis","displayName":"オクトポテウティス","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:cod"],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:orca":{"speciesId":"orca","displayName":"シャチ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:cod","minecraft:salmon"],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:panther":{"speciesId":"panther","displayName":"クロヒョウ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:beef","minecraft:porkchop","minecraft:mutton"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"predator"},
 "tfc:peafowl":{"speciesId":"peafowl","displayName":"クジャク","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:wheat_seeds"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"bird"},
 "tfc:penguin":{"speciesId":"penguin","displayName":"ペンギン","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:cod","minecraft:salmon"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"wild"},
 "tfc:pheasant":{"speciesId":"pheasant","displayName":"キジ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:wheat_seeds"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"bird"},
 "tfc:quail":{"speciesId":"quail","displayName":"ウズラ","adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE.quail.adultAgeDays,"eggSpecies":"quail","eggLayCooldownDays":OFFICIAL_LIVESTOCK_LIFECYCLE.quail.eggLayCooldownDays,"maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE.quail.maxUses,"productFamiliarityMin":15,"familiarityCap":35,hatchDays:OFFICIAL_LIVESTOCK_LIFECYCLE.quail.hatchDays,"requiredFamiliarity":30,"customBreeding":false,"feedItems":["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","minecraft:apple","minecraft:sweet_berries","tfc:fruit","tfc:dried_fruit","minecraft:carrot","minecraft:potato","minecraft:beetroot","tfc:vegetable","tfc:dried_vegetables","minecraft:wheat_seeds","minecraft:beetroot_seeds","minecraft:melon_seeds","minecraft:pumpkin_seeds","minecraft:bread","tfc:bread"],"grazeBlocks":[],"kind":"terrestrial","domestic":true,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"bird"},
 "tfc:rainbow_trout":{"speciesId":"rainbow_trout","displayName":"ニジマス","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":[],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:sabertooth":{"speciesId":"sabertooth","displayName":"サーベルタイガー","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:beef","minecraft:porkchop","minecraft:mutton"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"predator"},
 "tfc:smallmouth_bass":{"speciesId":"smallmouth_bass","displayName":"コクチバス","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":[],"grazeBlocks":[],"kind":"aquatic","domestic":false,"hungerPerDay":0,"thirstPerDay":0,"healthLossPerDay":0,"archetype":"aquatic"},
 "tfc:tiger":{"speciesId":"tiger","displayName":"トラ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:beef","minecraft:porkchop","minecraft:mutton"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"predator"},
 "tfc:turkey":{"speciesId":"turkey","displayName":"シチメンチョウ","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:wheat_seeds"],"grazeBlocks":[],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"bird"},
 "tfc:wildebeest":{"speciesId":"wildebeest","displayName":"ヌー","adultAgeDays":null,"requiredFamiliarity":0,"customBreeding":false,"feedItems":["minecraft:wheat"],"grazeBlocks":["minecraft:grass_block"],"kind":"terrestrial","domestic":false,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"wild"},
 "tfc:yak":{"speciesId":"yak","displayName":"ヤク","adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE.yak.adultAgeDays,"gestationDays":OFFICIAL_LIVESTOCK_LIFECYCLE.yak.gestationDays,"childCount":OFFICIAL_LIVESTOCK_LIFECYCLE.yak.childCount,"maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE.yak.maxUses,"productCooldownDays":OFFICIAL_LIVESTOCK_LIFECYCLE.yak.productCooldownDays,"productFamiliarityMin":15,"familiarityCap":35,"requiredFamiliarity":30,"customBreeding":true,"dairy":true,"feedItems":["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize"],"grazeBlocks":["minecraft:grass_block"],"kind":"terrestrial","domestic":true,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"livestock"},
 "tfc:dromedary_camel":{"speciesId":"dromedary_camel","displayName":"ヒトコブラクダ","adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE.dromedary_camel.adultAgeDays,"gestationDays":OFFICIAL_LIVESTOCK_LIFECYCLE.dromedary_camel.gestationDays,"childCount":OFFICIAL_LIVESTOCK_LIFECYCLE.dromedary_camel.childCount,"maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE.dromedary_camel.maxUses,"familiarityCap":35,"requiredFamiliarity":30,"customBreeding":true,"feedItems":["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","minecraft:apple","minecraft:sweet_berries","tfc:fruit","tfc:dried_fruit"],"grazeBlocks":["minecraft:grass_block"],"kind":"terrestrial","domestic":true,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"livestock"},
 "tfc:bactrian_camel":{"speciesId":"bactrian_camel","displayName":"フタコブラクダ","adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE.bactrian_camel.adultAgeDays,"gestationDays":OFFICIAL_LIVESTOCK_LIFECYCLE.bactrian_camel.gestationDays,"childCount":OFFICIAL_LIVESTOCK_LIFECYCLE.bactrian_camel.childCount,"maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE.bactrian_camel.maxUses,"productCooldownDays":OFFICIAL_LIVESTOCK_LIFECYCLE.bactrian_camel.productCooldownDays,"productFamiliarityMin":15,"familiarityCap":35,"requiredFamiliarity":30,"customBreeding":true,"wooly":true,"feedItems":["minecraft:wheat","tfc:grain","tfc:barley","tfc:oat","tfc:rye","tfc:rice","tfc:maize","minecraft:apple","minecraft:sweet_berries","tfc:fruit","tfc:dried_fruit"],"grazeBlocks":["minecraft:grass_block"],"kind":"terrestrial","domestic":true,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"livestock"},
 "tfc:cat":{"speciesId":"cat","displayName":"ネコ","adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE.cat.adultAgeDays,"gestationDays":OFFICIAL_LIVESTOCK_LIFECYCLE.cat.gestationDays,"childCount":OFFICIAL_LIVESTOCK_LIFECYCLE.cat.childCount,"maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE.cat.maxUses,"familiarityCap":35,"requiredFamiliarity":30,"customBreeding":true,"feedItems":["minecraft:cooked_beef","minecraft:cooked_porkchop","minecraft:cooked_chicken","minecraft:cooked_mutton","minecraft:cooked_cod","minecraft:cooked_salmon","tfc:cooked_meat"],"grazeBlocks":[],"kind":"terrestrial","domestic":true,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"pet"},
 "tfc:dog":{"speciesId":"dog","displayName":"イヌ","adultAgeDays":OFFICIAL_LIVESTOCK_LIFECYCLE.dog.adultAgeDays,"gestationDays":OFFICIAL_LIVESTOCK_LIFECYCLE.dog.gestationDays,"childCount":OFFICIAL_LIVESTOCK_LIFECYCLE.dog.childCount,"maxUses":OFFICIAL_LIVESTOCK_LIFECYCLE.dog.maxUses,"familiarityCap":35,"requiredFamiliarity":30,"customBreeding":true,"feedItems":["minecraft:beef","minecraft:porkchop","minecraft:chicken","minecraft:mutton","minecraft:rabbit","tfc:raw_meat","tfc:cooked_meat","tfc:spoiled_food"],"grazeBlocks":[],"kind":"terrestrial","domestic":true,"hungerPerDay":8,"thirstPerDay":12,"healthLossPerDay":0,"archetype":"pet"},
 "tfc:arctic_char":{speciesId:"arctic_char",displayName:"ホッキョクイワナ",requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0,archetype:"freshwater_fish"},
 "tfc:burbot":{speciesId:"burbot",displayName:"カワメンタイ",requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0,archetype:"freshwater_fish"},
 "tfc:muksun":{speciesId:"muksun",displayName:"ムクスン",requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0,archetype:"freshwater_fish"},
 "tfc:northern_pike":{speciesId:"northern_pike",displayName:"ノーザンパイク",requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0,archetype:"freshwater_fish"},
 "tfc:pacu":{speciesId:"pacu",displayName:"パクー",requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0,archetype:"freshwater_fish"},
 "tfc:peacock_bass":{speciesId:"peacock_bass",displayName:"ピーコックバス",requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0,archetype:"freshwater_fish"},
 "tfc:red_piranha":{speciesId:"red_piranha",displayName:"アカピラニア",requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0,archetype:"freshwater_fish"},
 "tfc:spotted_gudgeon":{speciesId:"spotted_gudgeon",displayName:"スポッテッドガジョン",requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0,archetype:"freshwater_fish"},
 "tfc:tilapia":{speciesId:"tilapia",displayName:"ティラピア",requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0,archetype:"freshwater_fish"},
 "tfc:armadillo":{speciesId:"armadillo",displayName:"アルマジロ",requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"terrestrial",domestic:false,hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0,archetype:"armadillo"},
 "tfc:bison":{speciesId:"bison",displayName:"バイソン",requiredFamiliarity:0,customBreeding:false,feedItems:[],grazeBlocks:[],kind:"terrestrial",domestic:false,hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0,archetype:"ramming_prey"},
 "tfc:leopard_seal":{speciesId:"leopard_seal",displayName:"ヒョウアザラシ",requiredFamiliarity:0,customBreeding:false,feedItems:["minecraft:cod","minecraft:salmon"],grazeBlocks:[],kind:"aquatic",domestic:false,hungerPerDay:8,thirstPerDay:0,healthLossPerDay:0,archetype:"leopard_seal"},
 "tfc:pond_turtle":{speciesId:"pond_turtle",displayName:"池のカメ",requiredFamiliarity:0,customBreeding:false,feedItems:["tfc:food/dried_kelp","tfc:food/dried_seaweed"],grazeBlocks:[],kind:"amphibian",domestic:false,hungerPerDay:0,thirstPerDay:0,healthLossPerDay:0,archetype:"turtle"},
};
const inv=p=>p.getComponent("minecraft:inventory")?.container;
function count(p,id){const c=inv(p);if(!c)return 0;let n=0;for(let i=0;i<c.size;i++){const s=c.getItem(i);if(s?.typeId===id)n+=s.amount;}return n;}
function take(p,id,n){const c=inv(p);if(!c||count(p,id)<n)return false;for(let i=0;i<c.size&&n>0;i++){const s=c.getItem(i);if(!s||s.typeId!==id)continue;const k=Math.min(n,s.amount);if(k===s.amount)c.setItem(i,undefined);else{s.amount-=k;c.setItem(i,s);}n-=k;}return n===0;}
function spawnBreakDrop(player,id,amount,location){
 try{
  const entity=player.dimension.spawnItem(new ItemStack(id,amount),location);
  if(entity)return true;
 }catch(error){console.warn("[TFC-Bedrook] block-break drop spawn failed; trying inventory fallback:",id,error);}
 const delivered=give(player,id,amount);
 if(!delivered)console.warn("[TFC-Bedrook] block-break drop could not be delivered:",id,amount);
 return delivered;
}
function give(p,id,n=1){
 const c=inv(p);if(!c)return false;
 const before=count(p,id);
 try{
  const rest=c.addItem(createOutputStack(id,n));
  if(rest){
   const dropped=p.dimension.spawnItem(rest,p.location);
   if(!dropped){
    const added=Math.max(0,count(p,id)-before);
    if(added>0)take(p,id,added);
    return false;
   }
  }
  return true;
 }catch(error){
  try{const added=Math.max(0,count(p,id)-before);if(added>0)take(p,id,added);}catch{}
  console.warn("[TFC-Bedrook] item delivery failed:",id,error);
  return false;
 }
}

/** Deliver crop harvests atomically into inventory; a full inventory must never consume a mature crop. */
function giveCropOutputs(player,outputs){
 const container=inv(player);if(!container)return false;
 let actualSlots,snapshots;
 try{
  actualSlots=Array.from({length:container.size},(_,index)=>container.getItem(index));
  snapshots=actualSlots.map(stack=>{
   if(!stack)return null;
   let hasLore=true;
   try{hasLore=stack.getLore().length>0;}catch{}
   return {typeId:stack.typeId,amount:stack.amount,maxAmount:stack.maxAmount,hasLore};
  });
 }catch(error){console.warn("[TFC-Bedrook] crop harvest inventory snapshot failed:",error);return false;}
 const maxStackSizes={};
 try{
  for(const [id,requested] of outputs){
   if(Math.max(0,Math.floor(Number(requested)||0))===0||maxStackSizes[id]!==undefined)continue;
   maxStackSizes[id]=new ItemStack(id,1).maxAmount;
  }
 }catch(error){console.warn("[TFC-Bedrook] crop harvest output definition lookup failed:",error);return false;}
 const planned=planCropOutputDelivery(snapshots,outputs,maxStackSizes);
 if(!planned.ok)return false;
 const applied=[];
 try{
  for(const operation of planned.operations){
   const {index}=operation;
   applied.push(operation);
   if(operation.kind==="existing"){
    const stack=actualSlots[index];
    stack.amount=operation.amount;
    container.setItem(index,stack);
   }else container.setItem(index,new ItemStack(operation.id,operation.amount));
  }
  return true;
 }catch(error){
  let rollbackComplete=true;
  for(const operation of applied.reverse()){
   try{
    if(operation.kind==="existing"){
     const stack=actualSlots[operation.index];
     stack.amount=operation.originalAmount;
     container.setItem(operation.index,stack);
    }else container.setItem(operation.index,undefined);
   }catch(rollbackError){rollbackComplete=false;console.warn("[TFC-Bedrook] crop harvest inventory rollback failed:",operation.index,rollbackError);}
  }
  console.warn("[TFC-Bedrook] crop harvest delivery failed:",error);
  // null means some output may remain in inventory: consume the crop state rather than risk duplicate delivery.
  return rollbackComplete?false:null;
 }
}
function fillWaterVessel(player,block){
 if(!player||!block)return;
 if(block.typeId!=="minecraft:water"&&block.typeId!=="minecraft:flowing_water"){player.sendMessage("§c水源に向けて土器を使ってください。");return;}
 let oceanWater=false;
 try{const biomeId=String(block.dimension.getBiome(block.location).id);oceanWater=/(?:^|:)(?:deep_)?(?:cold_|lukewarm_|warm_|frozen_)?ocean$/.test(biomeId);}catch{}
 const output=oceanWater?"tfc:salt_water_vessel":"tfc:water_vessel";
 if(count(player,"tfc:fired_vessel")<1){player.sendMessage("§c空の焼成土器が必要です。");return;}
 if(!give(player,output,1)){player.sendMessage("§c水入り土器を受け取れませんでした。空の土器は消費していません。");return;}
 if(!take(player,"tfc:fired_vessel",1)){take(player,output,1);player.sendMessage("§c空の土器を取り出せませんでした。");return;}
 if(oceanWater)player.sendMessage("§b海水を土器に汲みました。樽で酢と9:1の割合で混ぜると塩水（ブライン）になります。");
 else player.sendMessage("§b淡水を土器に汲みました。飲むと水分が回復します。");
}
function drinkWaterVessel(player){
 if(!player||player.typeId!=="minecraft:player")return;
 const state=deserializePlayerState(String(player.getDynamicProperty(STATE_KEY)??""));
 const result=consumeFood(state,{freshness:100,hydration:35,nutrition:{}});
 if(!result.consumed)return;
 if(count(player,"tfc:water_vessel")<1){player.sendMessage("§c水入り土器を手に持ってください。");return;}
 if(!give(player,"tfc:fired_vessel",1)){player.sendMessage("§c空の土器を受け取れませんでした。水入り土器は消費していません。");return;}
 if(!take(player,"tfc:water_vessel",1)){take(player,"tfc:fired_vessel",1);player.sendMessage("§c水入り土器を取り出せませんでした。");return;}
 try{player.setDynamicProperty(STATE_KEY,serializePlayerState(result.playerState));}
 catch(error){give(player,"tfc:water_vessel",1);take(player,"tfc:fired_vessel",1);console.warn("[TFC-Bedrook] hydration state save failed:",error);player.sendMessage("§c水分状態を保存できませんでした。処理を取り消しました。");return;}
 player.sendMessage("§b水を飲みました。水分 +35。空の土器が戻りました。");
}
function mixDough(player){
 if(!player||player.typeId!=="minecraft:player")return;
 const held=inv(player)?.getItem(player.selectedSlotIndex);
 if(held?.typeId!=="tfc:flour"){player.sendMessage("§e小麦粉を手に持って使ってください。");return;}
 if(count(player,"tfc:water_vessel")<1){player.sendMessage("§c水入り土器が必要です。");return;}
 if(!give(player,"tfc:dough",1)){player.sendMessage("§c生地を受け取れませんでした。材料は消費していません。");return;}
 if(!give(player,"tfc:fired_vessel",1)){take(player,"tfc:dough",1);player.sendMessage("§c空の土器を受け取れませんでした。材料は消費していません。");return;}
 if(!take(player,"tfc:flour",1)){take(player,"tfc:dough",1);take(player,"tfc:fired_vessel",1);player.sendMessage("§c小麦粉を取り出せませんでした。");return;}
 if(!take(player,"tfc:water_vessel",1)){give(player,"tfc:flour",1);take(player,"tfc:dough",1);take(player,"tfc:fired_vessel",1);player.sendMessage("§c水入り土器を取り出せませんでした。小麦粉を返却しました。");return;}
 player.sendMessage("§a小麦粉と水を混ぜて生地を作りました。空の土器が戻りました。");
}
const TFC_OFFICIAL_FRUIT_FOOD_IDS=Object.freeze(["blackberry","blueberry","bunchberry","cloudberry","cranberry","elderberry","gooseberry","raspberry","snowberry","strawberry","wintergreen_berry","banana","cherry","green_apple","lemon","olive","orange","peach","plum","red_apple"].map(id=>"tfc:food/"+id));
const EATEN_FRUIT_KEY="tfc:eaten_fruit_foods";
function recordEatenFruit(player,itemId){
 if(!player||player.typeId!=="minecraft:player"||!TFC_OFFICIAL_FRUIT_FOOD_IDS.includes(itemId))return false;
 let eaten=[];
 try{const raw=player.getDynamicProperty(EATEN_FRUIT_KEY);if(typeof raw==="string"){const parsed=JSON.parse(raw);if(Array.isArray(parsed))eaten=parsed.filter(id=>TFC_OFFICIAL_FRUIT_FOOD_IDS.includes(id));}}
 catch(error){console.warn("[TFC-Bedrook] eaten fruit state read failed:",player.id,error);return false;}
 const next=[...new Set([...eaten,itemId])].sort();
 try{player.setDynamicProperty(EATEN_FRUIT_KEY,JSON.stringify(next));}
 catch(error){console.warn("[TFC-Bedrook] eaten fruit state save failed:",player.id,error);return false;}
 if(TFC_OFFICIAL_FRUIT_FOOD_IDS.every(id=>next.includes(id)))recordAchievement(player,"world.fruit");
 return true;
}
function food(event,params){const p=event?.source;if(!p||p.typeId!=="minecraft:player")return;const s=deserializePlayerState(String(p.getDynamicProperty(STATE_KEY)??""));const itemId=String(params.itemId??"");const freshness=readStackFreshness(event.itemStack?.getLore?.()??[])?.freshness??100;const nutrition=params.category?{[params.category]:Number(params.nutrition??0)}:{};const result=consumeFood(s,{freshness,hydration:Number(params.hydration??0),nutrition});if(!result.consumed){p.sendMessage("§cこの食品は腐敗していて食べられません。");return;}p.setDynamicProperty(STATE_KEY,serializePlayerState(result.playerState));if(itemId==="tfc:bread")recordAchievement(p,"world.bread");if(itemId==="tfc:spoiled_food")recordAchievement(p,"world.eat_rotten_food");recordEatenFruit(p,itemId);const nutritionTotals=result.playerState.nutrition??{};if(["grain","fruit","vegetables","protein","dairy"].every(category=>Number(nutritionTotals[category]??0)>=100))recordAchievement(p,"world.full_nutrition");p.sendMessage("§a"+(itemId||"食品")+"の栄養・水分を反映しました。");}
function tickFoodContainerFreshness(container,dimension,location,nowTick,{sealed=false}={}){
 if(!container)return;
 const temperatureC=temperatureAt(dimension,location);
 for(let slot=0;slot<container.size;slot++){
  try{
   const stack=container.getItem(slot);if(!stack)continue;
   const baseDecayPerHour=FOOD_DECAY_PROFILES[stack.typeId];if(baseDecayPerHour===undefined)continue;
   let lore=[];try{lore=stack.getLore();}catch{}
   const result=advanceStackFreshness(lore,nowTick,{temperatureC,baseDecayPerHour:baseDecayPerHour*(sealed?0.5:1)});
   if(result.food.spoiled){container.setItem(slot,new ItemStack("tfc:spoiled_food",stack.amount));continue;}
   stack.setLore(result.lore);container.setItem(slot,stack);
  }catch(error){console.warn("[TFC-Bedrook] food stack freshness update deferred for slot",slot,error);}
 }
}
function saveTrackedFoodContainers(){
 const entries=[...trackedFoodContainers.entries()].map(([key,value])=>({key,dimensionId:value.dimensionId,location:value.location}));
 try{world.setDynamicProperty(TRACKED_FOOD_CONTAINERS_KEY,JSON.stringify(entries));trackedFoodContainersDirty=false;return true;}
 catch(error){trackedFoodContainersDirty=true;console.warn("[TFC-Bedrook] tracked food container save failed:",error);return false;}
}
function loadTrackedFoodContainers(){
 let raw;
 try{raw=world.getDynamicProperty(TRACKED_FOOD_CONTAINERS_KEY);}
 catch(error){console.warn("[TFC-Bedrook] tracked food container registry read deferred:",error);return;}
 if(typeof raw!=="string")return;
 let entries;
 try{entries=JSON.parse(raw);}
 catch(error){
  console.warn("[TFC-Bedrook] tracked food container registry was corrupt; resetting invalid registry:",error);
  trackedFoodContainers.clear();trackedFoodContainersDirty=true;saveTrackedFoodContainers();return;
 }
 if(!Array.isArray(entries)){trackedFoodContainersDirty=true;saveTrackedFoodContainers();return;}
  let repaired=entries.length>128;
  const seenKeys=new Set();
  for(const entry of entries.slice(-128)){
   const location=entry?.location,dimensionId=typeof entry?.dimensionId==="string"?normalizeDimensionId(entry.dimensionId):null;
   if(!dimensionId||!location||![location.x,location.y,location.z].every(value=>Number.isFinite(value)&&Number.isInteger(value))){repaired=true;continue;}
   const normalizedLocation={x:location.x,y:location.y,z:location.z},key=dimensionId+":"+location.x+","+location.y+","+location.z;
   if(entry.key!==key||seenKeys.has(key))repaired=true;
   seenKeys.add(key);
   trackedFoodContainers.set(key,{dimensionId,location:normalizedLocation});
  }
  trackedFoodContainersDirty=repaired;
  if(repaired)saveTrackedFoodContainers();
}
function getBlockInventoryContainer(block){
 try{const component=block.getComponent("minecraft:inventory");if(component?.container)return component.container;}catch{}
 try{const component=block.getComponent("inventory");if(component?.container)return component.container;}catch{}
 return undefined;
}
function foodContainerSummary(container){
 if(!container)return "容器の内容を読み取れませんでした。";
 const lines=[];
 for(let slot=0;slot<container.size;slot++){
  const stack=container.getItem(slot);if(!stack)continue;
  const name=ITEM_LABELS[stack.typeId]??stack.typeId.replace(/^tfc:/,"").replaceAll("_"," ");
  if(stack.typeId==="tfc:spoiled_food"){lines.push("§c"+name+" ×"+stack.amount+"（腐敗）");continue;}
  if(FOOD_DECAY_PROFILES[stack.typeId]===undefined)continue;
  let lore=[];try{lore=stack.getLore();}catch{}
  const freshness=readStackFreshness(lore).freshness;
  const status=freshness>=75?"新鮮":freshness>=40?"劣化中":freshness>0?"腐敗間近":"腐敗";
  const color=freshness>=75?"§a":freshness>=40?"§e":"§c";
  lines.push(color+name+" ×"+stack.amount+"（鮮度 "+Math.round(freshness)+"% / "+status+"）");
 }
 return lines.length?lines.join("\n"):"食品は入っていません。";
}
function trackFoodContainer(block){
 try{
  const container=getBlockInventoryContainer(block);
  if(!container)return;
  const location={x:Math.floor(block.location.x),y:Math.floor(block.location.y),z:Math.floor(block.location.z)};
  const dimensionId=normalizeDimensionId(block.dimension.id),key=dimensionId+":"+location.x+","+location.y+","+location.z;
  if(trackedFoodContainers.has(key))return;
  if(trackedFoodContainers.size>=128){console.warn("[TFC-Bedrook] tracked food container limit reached; existing records preserved");return;}
  trackedFoodContainers.set(key,{dimensionId,location});
  trackedFoodContainersDirty=true;
  saveTrackedFoodContainers();
 }catch{}
}
function tickTrackedFoodContainers(nowTick){
 let changed=false;
 if(trackedFoodContainersDirty)saveTrackedFoodContainers();
 const entries=[...trackedFoodContainers.entries()];
 if(!entries.length){trackedFoodContainerCursor=0;return;}
 const start=trackedFoodContainerCursor%entries.length,workCount=Math.min(16,entries.length);
 for(let offset=0;offset<workCount;offset++){
  const [key,entry]=entries[(start+offset)%entries.length];
  try{
   const dimension=world.getDimension(entry.dimensionId),block=dimension.getBlock(entry.location);
   if(!block)continue;
   const container=getBlockInventoryContainer(block);
   if(!container){trackedFoodContainers.delete(key);changed=true;continue;}
   tickFoodContainerFreshness(container,dimension,entry.location,nowTick,{sealed:readWorldState(posKey(block,"container_sealed"),false)===true});
  }catch(error){console.warn("[TFC-Bedrook] tracked food container update deferred:",key,error);}
 }
 trackedFoodContainerCursor=(start+workCount)%Math.max(1,trackedFoodContainers.size);
 if(changed){trackedFoodContainersDirty=true;saveTrackedFoodContainers();}
}
function tickFoodFreshness(player,nowTick){
 const container=inv(player);if(!container)return;
 tickFoodContainerFreshness(container,player.dimension,player.location,nowTick);
}
function posKey(block,kind){const l=block.location;return "tfc:"+kind+":"+block.dimension.id+":"+Math.floor(l.x)+","+Math.floor(l.y)+","+Math.floor(l.z);}
function readWorldState(key,fallback){try{const raw=world.getDynamicProperty(key);return typeof raw==="string"?JSON.parse(raw):fallback;}catch{return fallback;}}
function writeWorldState(key,value){try{world.setDynamicProperty(key,value===null?undefined:JSON.stringify(value));return true;}catch(error){console.warn("[TFC-Bedrook] world state save:",error);return false;}}
function readCropTickJournal(key){try{const raw=world.getDynamicProperty(key);if(raw===undefined)return {present:false,valid:true,journal:null};if(typeof raw!=="string")return {present:true,valid:false,journal:null};const journal=JSON.parse(raw);return journal&&typeof journal==="object"&&!Array.isArray(journal)?{present:true,valid:true,journal}:{present:true,valid:false,journal:null};}catch{return {present:true,valid:false,journal:null};}}
function writeWorldStateIfChanged(key,value){const serialized=value===null?undefined:JSON.stringify(value);try{if(world.getDynamicProperty(key)===serialized)return true;}catch{}try{world.setDynamicProperty(key,serialized);return true;}catch(error){console.warn("[TFC-Bedrook] world state save:",error);return false;}}

const PROSPECTING_ORES=Object.freeze({
 "minecraft:coal_ore":"石炭","minecraft:deepslate_coal_ore":"石炭",
 "minecraft:copper_ore":"銅","minecraft:deepslate_copper_ore":"銅",
 "minecraft:iron_ore":"鉄","minecraft:deepslate_iron_ore":"鉄",
 "minecraft:gold_ore":"金","minecraft:deepslate_gold_ore":"金",
 "minecraft:redstone_ore":"レッドストーン","minecraft:deepslate_redstone_ore":"レッドストーン",
 "minecraft:lapis_ore":"ラピスラズリ","minecraft:deepslate_lapis_ore":"ラピスラズリ",
 "minecraft:diamond_ore":"ダイヤモンド","minecraft:deepslate_diamond_ore":"ダイヤモンド",
 "minecraft:emerald_ore":"エメラルド","minecraft:deepslate_emerald_ore":"エメラルド",
 "minecraft:nether_quartz_ore":"ネザークォーツ","minecraft:nether_gold_ore":"ネザー金"
});
const TFC_PROSPECTING_ORES=getProspectingOreBlockMap();
const PROSPECTING_ORE_LABELS=Object.freeze({amethyst:"紫水晶",bituminous_coal:"瀝青炭",borax:"ホウ砂",cryolite:"氷晶石",ruby:"ルビー",diamond:"ダイヤモンド",emerald:"エメラルド",garnierite:"珪ニッケル鉱",graphite:"黒鉛",gypsum:"石膏",halite:"岩塩",lapis_lazuli:"ラピスラズリ",lignite:"褐炭",bismuthinite:"輝蒼鉛鉱",cassiterite:"錫石",cinnabar:"辰砂",hematite:"赤鉄鉱",limonite:"褐鉄鉱",magnetite:"磁鉄鉱",malachite:"孔雀石",native_copper:"自然銅",native_gold:"自然金",native_silver:"自然銀",sphalerite:"閃亜鉛鉱",tetrahedrite:"四面銅鉱",opal:"オパール",saltpeter:"硝石",sulfur:"硫黄",sylvite:"シルバイト",pyrite:"黄鉄鉱"});
const PROSPECTING_ABUNDANCE={trace:"痕跡",small:"少量",medium:"中程度",large:"豊富",very_large:"非常に豊富"};
function prospect(player,centerBlock){
 if(!player||!centerBlock)return;
 const center=centerBlock.location,counts={},radius=12;
 let samples=0,hostRock=centerBlock.typeId;
 for(let dx=-radius;dx<=radius;dx++)for(let dz=-radius;dz<=radius;dz++)for(let dy=-radius;dy<=radius;dy++){
  try{
   const block=centerBlock.dimension.getBlock({x:Math.floor(center.x)+dx,y:Math.floor(center.y)+dy,z:Math.floor(center.z)+dz});
   if(!block)continue;samples++;
   const ore=PROSPECTING_ORES[block.typeId]??TFC_PROSPECTING_ORES[block.typeId];if(ore)counts[ore]=(counts[ore]??0)+1;
  }catch{}
 }
 const summary=summarizeOreSamples(counts);
 const lines=summary.slice(0,5).map(entry=>(PROSPECTING_ORE_LABELS[entry.ore]??entry.ore)+": "+entry.count+"ブロック（"+PROSPECTING_ABUNDANCE[entry.abundance]+"）");
 const body=`基準岩石: ${hostRock}
調査範囲: 25×25×25ブロック
調査ブロック数: ${samples}

${lines.length?lines.join("\n"):"鉱石は検出されませんでした。"}

これは周辺ブロックの簡易調査結果です。鉱脈の正確な形状・深度分布は地形/鉱脈生成の接続後に拡張します。`;
 const form=new ActionFormData().title("地質調査結果").body(body).button("閉じる");
 void form.show(player).catch(()=>player.sendMessage("§6地質調査結果§r\n"+body));
}

const FUELS={
"minecraft:coal":{id:"coal",duration:2200,temperatureC:1415},
"minecraft:charcoal":{id:"charcoal",duration:1800,temperatureC:1350},
"minecraft:stick":{id:"stick",duration:600,temperatureC:900},
"minecraft:oak_log":{id:"oak_log",duration:2250,temperatureC:728},
"minecraft:spruce_log":{id:"spruce_log",duration:1500,temperatureC:608},
"minecraft:birch_log":{id:"birch_log",duration:1750,temperatureC:652},
"minecraft:jungle_log":{id:"jungle_log",duration:1500,temperatureC:700},
"minecraft:acacia_log":{id:"acacia_log",duration:1000,temperatureC:650},
"minecraft:dark_oak_log":{id:"dark_oak_log",duration:1750,temperatureC:700}
};

function stationJobKey(block){return posKey(block,"station_job");}
function getStationInputFoodFreshness(player,inputs){
 const container=inv(player);if(!container)return undefined;
 const slots=[],stacks=[];
 const temperatureC=temperatureAt(player.dimension,player.location),nowTick=system.currentTick;
 for(let slot=0;slot<container.size;slot++){
  const stack=container.getItem(slot);if(!stack||FOOD_DECAY_PROFILES[stack.typeId]===undefined)continue;
  slots.push(slot);
  stacks.push({typeId:stack.typeId,amount:stack.amount,lore:stack.getLore(),baseDecayPerHour:FOOD_DECAY_PROFILES[stack.typeId]});
 }
 const result=advanceStationFoodFreshness(stacks,inputs,Object.keys(FOOD_DECAY_PROFILES),nowTick,{temperatureC});
 for(let index=0;index<slots.length;index++){
  const slot=slots[index],stack=container.getItem(slot),advanced=result.stacks[index];
  if(!stack||!advanced)continue;
  stack.setLore(advanced.lore);container.setItem(slot,stack);
 }
 return {freshness:result.freshness,spoiledInput:result.spoiledInput};
}
function completeStationJob(key,dimension,location){
 let job=readWorldState(key,null);if(!isStationJobDue(job))return false;
 try{
  for(const [id,n] of getPendingStationOutputs(job)){
   dimension.spawnItem(createOutputStack(id,n,job.foodFreshness),location);
   job=markStationOutputDelivered(job,id);
   writeWorldState(key,job);
  }
  writeWorldState(key,null);
  const player=world.getAllPlayers().find(p=>p.id===job.playerId);
  if(player)player.sendMessage("§a加工完了。完成品を設備の場所に搬出しました。");
  return true;
 }catch(error){
  writeWorldState(key,markStationJobRecoverable(job));
  console.warn("[TFC-Bedrook] output retained for recovery:",error);return false;
 }
}
function recoverPlayerStationJobs(player){
 if(!player)return;
 let ids=[];try{ids=world.getDynamicPropertyIds();}catch{return;}
 for(const key of ids){if(!key.startsWith("tfc:station_job:"))continue;const job=readWorldState(key,null);if(!job||job.playerId!==player.id)continue;
  let dimension;try{dimension=world.getDimension(job.dimensionId);}catch{continue;}
  const location=job.location;if(!location)continue;
  const remaining=Math.max(0,job.endsAt-Date.now());
  if(remaining===0)completeStationJob(key,dimension,location);else scheduleStationJob(key,dimension,location,remaining/50);
 }
}
function scheduleStationJob(key,dimension,location,delayTicks){
 system.runTimeout(()=>{try{completeStationJob(key,dimension,location);}catch(error){console.warn("[TFC-Bedrook] station job completion:",error);}},Math.max(1,Math.ceil(delayTicks)));
}
async function processQuernManually(player,block,recipe){
 const held=inv(player)?.getItem(player.selectedSlotIndex);
 if(held?.typeId!=="tfc:handstone"){player.sendMessage("§e上臼石を手に持って石臼を操作してください。");return;}
 const missing=Object.entries(recipe.inputs).filter(([itemId,amount])=>count(player,itemId)<amount);
 if(missing.length){player.sendMessage("§c材料不足: "+missing.map(([id,n])=>(ITEM_LABELS[id]??id)+" ×"+n).join("、"));return;}
 for(let turn=0;turn<3;turn++){
  const form=new ActionFormData().title("石臼").body(`穀物を挽いています。\n手動回転: ${turn+1} / 3\n上臼石を回してください。`).button("上臼を回す").button("中止");
  let response;try{response=await form.show(player);}catch{player.sendMessage("§e石臼UIを開けませんでした。材料は消費されていません。");return;}
  if(!response||response.canceled||response.selection!==0){player.sendMessage("§e粉挽きを中止しました。材料は消費されていません。");return;}
  const current=inv(player)?.getItem(player.selectedSlotIndex);
  if(current?.typeId!=="tfc:handstone"||block.typeId!=="tfc:quern"){player.sendMessage("§c石臼か上臼石が手元からなくなりました。");return;}
 }
 const removed=[];
 for(const [itemId,amount] of Object.entries(recipe.inputs)){
  if(!take(player,itemId,amount)){
   for(const [restoreId,restoreAmount] of removed)give(player,restoreId,restoreAmount);
   player.sendMessage("§c材料を取り出せませんでした。取り出し済みの材料は返却しました。");return;
  }
  removed.push([itemId,amount]);
 }
 for(const [itemId,amount] of Object.entries(recipe.outputs))give(player,itemId,amount);
 player.sendMessage("§a粉挽き完了: "+recipe.title);
}

const SMALL_VESSEL_CONTENTS_KEY="tfc:small_vessel_contents";
function readSmallVesselState(stack,nowMs,temperatureC){
 let input={};try{const raw=stack?.getDynamicProperty(SMALL_VESSEL_CONTENTS_KEY);if(typeof raw==="string")input=JSON.parse(raw);}catch{}
 return advanceSmallVesselState(createSmallVesselState(input),nowMs,FOOD_DECAY_PROFILES,temperatureC);
}
function writeSmallVesselState(player,slot,state){
 const container=inv(player);if(!container)return false;
 const stack=container.getItem(slot);if(stack?.typeId!=="tfc:small_vessel")return false;
 try{stack.setDynamicProperty(SMALL_VESSEL_CONTENTS_KEY,JSON.stringify(state));container.setItem(slot,stack);return true;}catch(error){console.warn("[TFC-Bedrook] small vessel save:",error);return false;}
}
function smallVesselSlotLabel(slot,index){
 const name=ITEM_LABELS[slot.id]??slot.id.replace(/^tfc:/,"").replaceAll("_"," ");
 return (index+1)+". "+name+" ×"+slot.amount+(FOOD_DECAY_PROFILES[slot.id]!==undefined?"（鮮度 "+Math.round(slot.freshness??100)+"%）":"");
}
async function smallVesselUseUnlocked(player){
 if(!player)return;
 const container=inv(player),vesselSlot=player.selectedSlotIndex;
 if(!container){player.sendMessage("§cインベントリを読み取れません。");return;}
 const vessel=container.getItem(vesselSlot);
 if(vessel?.typeId!=="tfc:small_vessel"){player.sendMessage("§c小型食品壺を手に持ってください。");return;}
 const now=Date.now(),temperature=temperatureAt(player.dimension,player.location);
 const state=readSmallVesselState(vessel,now,temperature);
 if(!writeSmallVesselState(player,vesselSlot,state)){player.sendMessage("§c小型壺の内容を保存できませんでした。");return;}
 const occupied=state.slots.map((slot,index)=>slot?smallVesselSlotLabel(slot,index):null).filter(Boolean);
 const form=new ActionFormData().title("小型食品壺").body(`容量: ${state.slots.filter(Boolean).length} / 4\n食品は壺の中で通常の50%の速度で鮮度が低下します。\n\n${occupied.length?occupied.join("\n"):"空です。"}`)
  .button("インベントリから収納")
  .button("壺から取り出す")
  .button("閉じる");
 let response;try{response=await form.show(player);}catch{return;}
 if(response.canceled||response.selection===2)return;
 if(container.getItem(vesselSlot)?.typeId!=="tfc:small_vessel"){player.sendMessage("§c小型壺が手元からなくなりました。");return;}
 if(response.selection===0){
  const candidates=[];
  for(let i=0;i<container.size;i++){
   if(i===vesselSlot)continue;
   const item=container.getItem(i);
   if(!item||(!FOOD_DECAY_PROFILES[item.typeId]&&item.typeId!=="tfc:spoiled_food"))continue;
   candidates.push({index:i,item});
  }
  if(!candidates.length){player.sendMessage("§e収納できるアイテムがインベントリにありません。");return;}
  const pick=new ActionFormData().title("収納するアイテム").body("収納するスタックを選んでください。");
  for(const entry of candidates)pick.button((ITEM_LABELS[entry.item.typeId]??entry.item.typeId)+" ×"+entry.item.amount);
  pick.button("戻る");
  let choice;try{choice=await pick.show(player);}catch{return;}
  if(choice.canceled||choice.selection>=candidates.length)return;
  const chosen=candidates[choice.selection],held=container.getItem(chosen.index);
  if(!held||held.typeId!==chosen.item.typeId||held.amount!==chosen.item.amount){player.sendMessage("§eインベントリが変化したため収納を中止しました。");return;}
  const prepared=refreshFoodStackForVessel(held,container,chosen.index,player.dimension,player.location);
  if(!prepared?.ok){player.sendMessage("§c食品の鮮度を更新できませんでした。収納を中止しました。");return;}
  if(prepared.spoiled){player.sendMessage("§c食品が腐敗していたため収納できません。");return;}
  const inserted=insertSmallVesselItem(state,{id:held.typeId,amount:held.amount,lore:prepared.lore,freshness:prepared.freshness},Date.now());
  if(!inserted.ok){player.sendMessage(inserted.reason==="full"?"§c小型壺が満杯です。":"§cこのアイテムは収納できません。");return;}
  if(!writeSmallVesselState(player,vesselSlot,inserted.state)){player.sendMessage("§c小型壺の保存に失敗しました。アイテムは消費していません。");return;}
  try{
   container.setItem(chosen.index,undefined);
   if(container.getItem(chosen.index)){
    if(!writeSmallVesselState(player,vesselSlot,state))console.warn("[TFC-Bedrook] small vessel insertion rollback failed:",vesselSlot,chosen.index);
    player.sendMessage("§c収納元アイテムを消費できませんでした。収納を取り消しました。");return;
   }
  }catch(error){
   let sourceRemains=true;try{sourceRemains=Boolean(container.getItem(chosen.index));}catch{}
   if(sourceRemains&&!writeSmallVesselState(player,vesselSlot,state))console.warn("[TFC-Bedrook] small vessel insertion rollback failed:",vesselSlot,chosen.index);
   if(sourceRemains){player.sendMessage("§c収納元アイテムを消費できませんでした。収納を取り消しました。");console.warn("[TFC-Bedrook] small vessel source removal failed:",error);return;}
  }
  player.sendMessage("§a小型壺に収納しました。");return;
 }
 if(response.selection===1){
  const choices=state.slots.map((slot,index)=>slot?{slot,index}:null).filter(Boolean);
  if(!choices.length){player.sendMessage("§e小型壺は空です。");return;}
  const pick=new ActionFormData().title("小型壺から取り出す").body("取り出すアイテムを選んでください。");
  for(const entry of choices)pick.button(smallVesselSlotLabel(entry.slot,entry.index));
  pick.button("戻る");
  let choice;try{choice=await pick.show(player);}catch{return;}
  if(choice.canceled||choice.selection>=choices.length)return;
  const removed=removeSmallVesselItem(state,choices[choice.selection].index);
  if(!removed.ok)return;
  if(container.getItem(vesselSlot)?.typeId!=="tfc:small_vessel"){player.sendMessage("§c小型壺が手元からなくなりました。");return;}
  const stack=new ItemStack(removed.item.id,removed.item.amount);
  const lore=FOOD_DECAY_PROFILES[removed.item.id]!==undefined
   ?writeStackFreshness(removed.item.lore??[],removed.item.freshness??100,system.currentTick)
   :(removed.item.lore??[]);
  if(lore.length)stack.setLore(lore);
  if(!writeSmallVesselState(player,vesselSlot,removed.state)){
   player.sendMessage("§c小型壺の保存に失敗しました。食品は取り出していません。");return;
  }
  if(!deliverBarrelStack(player,stack)){
   if(!writeSmallVesselState(player,vesselSlot,state))console.warn("[TFC-Bedrook] small vessel extraction rollback failed:",vesselSlot);
   player.sendMessage("§c搬出に失敗しました。食品は小型壺に戻しました。");return;
  }
  player.sendMessage("§a"+(ITEM_LABELS[removed.item.id]??removed.item.id)+"を取り出しました。");return;
 }
}
async function smallVesselUse(player){
 if(!player)return;
 const key="small_vessel:"+player.id+":"+player.selectedSlotIndex;
 return runContainerInteraction(key,player,()=>smallVesselUseUnlocked(player));
}
function refreshFoodStackForVessel(stack,container,slot,dimension,location){
 if(!stack||!container)return {ok:false,reason:"missing"};
 let lore=[];try{lore=stack.getLore?.()??[];}catch{return {ok:false,reason:"lore_unavailable"};}
 const baseDecayPerHour=FOOD_DECAY_PROFILES[stack.typeId];
 if(baseDecayPerHour===undefined)return {ok:true,lore,freshness:100,spoiled:false};
 const result=advanceStackFreshness(lore,system.currentTick,{
  temperatureC:temperatureAt(dimension,location),
  baseDecayPerHour
 });
 if(result.food.spoiled){
  container.setItem(slot,new ItemStack("tfc:spoiled_food",stack.amount));
  return {ok:true,lore:[],freshness:0,spoiled:true};
 }
 try{stack.setLore(result.lore);container.setItem(slot,stack);}
 catch(error){console.warn("[TFC-Bedrook] vessel source freshness save failed:",error);return {ok:false,reason:"save_failed"};}
 return {ok:true,lore:result.lore,freshness:result.food.freshness,spoiled:false};
}
function largeVesselKey(block){return posKey(block,"large_vessel");}
function dropBatchId(raw,key){
 if(typeof raw?._dropBatchId==="string"&&raw._dropBatchId.length>0)return raw._dropBatchId;
 const id="tfc_drop_"+Date.now().toString(36)+"_"+Math.floor(Math.random()*0xFFFFFF).toString(36);
 if(!writeWorldState(key,{...raw,_dropBatchId:id}))return null;
 return id;
}
function enqueueContainerDropBatch(block,key,raw,descriptors){
 const batch=dropBatchId(raw,key);
 if(!batch)return false;
 const loaded=loadWorldDropJournal(world);
 if(!["empty","valid"].includes(loaded.status)){
  console.warn("[TFC-Bedrook] container recovery journal unavailable; source preserved:",loaded.status);
  return false;
 }
 try{
  const records=[];
  for(const descriptor of descriptors){
   if(!descriptor?.stack)continue;
   const encoded=serializeRecoverableItemStack(descriptor.stack);
   if(!encoded.ok)throw new Error("item snapshot refused: "+encoded.reason);
   records.push({
    token:batch+"_"+descriptor.suffix,
    dimensionId:block.dimension.id,
    location:{x:block.location.x,y:block.location.y,z:block.location.z},
    stack:encoded.stack,
    sourceKey:key,
    batchId:batch,
    sourceCleared:false,
    createdAt:Date.now()
   });
  }
  if(records.length===0)return writeWorldState(key,null);
  const next=enqueueRecoverableDrops(loaded.journal??createDropJournal(),records);
  const saved=saveWorldDropJournal(world,next);
  if(!saved.saved){console.warn("[TFC-Bedrook] container recovery journal save failed:",saved.status,saved.error);return false;}
  if(!writeWorldState(key,null)){
   console.warn("[TFC-Bedrook] recovery batch saved but source cleanup is pending:",key);
   return false;
  }
  const acknowledged={
   ...next,
   entries:next.entries.map(entry=>entry.sourceKey===key&&entry.batchId===batch
    ?{...entry,sourceCleared:true}:entry)
  };
  if(!saveWorldDropJournal(world,acknowledged).saved){
   console.warn("[TFC-Bedrook] source was cleared but acknowledgement persistence is pending:",key);
   return false;
  }
  return true;
 }catch(error){
  console.warn("[TFC-Bedrook] container drop batch preparation failed; source preserved:",key,error);
  return false;
 }
}
function dropLargeVesselContents(block){
 if(!block)return;
 const key=largeVesselKey(block),raw=readWorldState(key,{}),state=createLargeVesselState(raw);
 try{
  if(raw?.slots!==undefined&&(!Array.isArray(raw.slots)||raw.slots.some((item,index)=>item&&!state.slots[index]))){
   console.warn("[TFC-Bedrook] large vessel contains unrecognized saved slot data; refusing to clear:",key);
   return;
  }
  const descriptors=[];
  for(let index=0;index<state.slots.length;index++){
   const item=state.slots[index];if(!item)continue;
   const stack=new ItemStack(item.id,item.amount);
   const lore=FOOD_DECAY_PROFILES[item.id]!==undefined
    ?writeStackFreshness(item.lore??[],item.freshness??100,system.currentTick):(item.lore??[]);
   if(lore.length)stack.setLore(lore);
   descriptors.push({suffix:"slot_"+index,stack});
  }
  if(!enqueueContainerDropBatch(block,key,raw,descriptors)){
   console.warn("[TFC-Bedrook] large vessel recovery batch was not committed; saved contents retained:",key);
  }
 }catch(error){console.warn("[TFC-Bedrook] large vessel contents recovery failed:",error);}
}
function vesselSlotLabel(slot,index){
 const name=ITEM_LABELS[slot.id]??slot.id.replace(/^tfc:/,"").replaceAll("_"," ");
 return (index+1)+". "+name+" ×"+slot.amount+(FOOD_DECAY_PROFILES[slot.id]!==undefined?"（鮮度 "+Math.round(slot.freshness??100)+"%）":"");
}
function sealLargeVesselWithClaySeal(player,block){
 if(!player||!block)return;
 if(containerInteractionLocks.has(largeVesselKey(block))){player.sendMessage("§e大型壺は別のプレイヤーが操作中です。");return;}
 const held=inv(player)?.getItem(player.selectedSlotIndex);
 if(held?.typeId!=="tfc:clay_seal"){player.sendMessage("§c粘土の封印具を手に持ってください。");return;}
 const key=largeVesselKey(block),now=Date.now();
 const state=advanceLargeVesselState(createLargeVesselState(readWorldState(key,{})),now,FOOD_DECAY_PROFILES,temperatureAt(block.dimension,block.location));
 const next=toggleLargeVesselSeal(state);
 if(!writeWorldState(key,next)){player.sendMessage("§c封印状態を保存できませんでした。");return;}
 player.sendMessage(next.sealed?"§b大型壺を封印しました。食品の腐敗速度が半分になります。":"§e大型壺を開封しました。");
}
async function largeVesselInteractUnlocked(player,block){
 if(!player||!block)return;
 const key=largeVesselKey(block);
 const now=Date.now();
 const temperature=temperatureAt(block.dimension,block.location);
 let state=advanceLargeVesselState(createLargeVesselState(readWorldState(key,{})),now,FOOD_DECAY_PROFILES,temperature);
 if(!writeWorldState(key,state)){player.sendMessage("§c大型壺の状態を読み込めませんでした。");return;}
 const occupied=state.slots.map((slot,index)=>slot? vesselSlotLabel(slot,index):null).filter(Boolean);
 const body="容量: "+state.slots.filter(Boolean).length+" / 9 スロット\n状態: "+(state.sealed?"§b封印中":"§e開封中")+"\n\n"+(occupied.length?occupied.join("\n"):"空です。")+"\n\n食品は封印中、通常の50%の速度で鮮度が低下します。";
 const form=new ActionFormData().title("大型食品壺").body(body)
  .button("手持ちアイテムを収納")
  .button("収納品を取り出す")
  .button(state.sealed?"封印を開く":"粘土の封印具で封印")
  .button("閉じる");
 let response;try{response=await form.show(player);}catch{return;}
 if(block.typeId!=="tfc:large_vessel"){player.sendMessage("§e大型壺が破壊されたため操作を中止しました。");return;}
 if(response.canceled||response.selection===3)return;
 if(response.selection===0){
  if(state.sealed){player.sendMessage("§c先に封印を開いてください。");return;}
  const playerInventory=inv(player),held=playerInventory?.getItem(player.selectedSlotIndex);
  if(!held){player.sendMessage("§e収納したいアイテムを手に持ってください。");return;}
  if(!FOOD_DECAY_PROFILES[held.typeId]&&held.typeId!=="tfc:spoiled_food"){player.sendMessage("§c大型食品壺には食品だけを収納できます。");return;}
  const prepared=refreshFoodStackForVessel(held,playerInventory,player.selectedSlotIndex,block.dimension,block.location);
  if(!prepared?.ok){player.sendMessage("§c食品の鮮度を更新できませんでした。収納を中止しました。");return;}
  if(prepared.spoiled){player.sendMessage("§c食品が腐敗していたため収納できません。");return;}
  const oldState=state;
  const inserted=insertLargeVesselItem(state,{id:held.typeId,amount:held.amount,lore:prepared.lore,freshness:prepared.freshness},now);
  if(!inserted.ok){player.sendMessage(inserted.reason==="full"?"§c大型壺が満杯です。":"§c収納できません。");return;}
  if(!writeWorldState(key,inserted.state)){player.sendMessage("§c壺の保存に失敗しました。アイテムは消費していません。");return;}
  if(!take(player,held.typeId,held.amount)){writeWorldState(key,oldState);player.sendMessage("§c手持ちアイテムを取り出せませんでした。収納を取り消しました。");return;}
  player.sendMessage("§a大型壺に収納しました。");return;
 }
 if(response.selection===1){
  if(state.sealed){player.sendMessage("§c封印を開いてから取り出してください。");return;}
  const choices=state.slots.map((slot,index)=>slot?{slot,index}:null).filter(Boolean);
  if(!choices.length){player.sendMessage("§e大型壺は空です。");return;}
  const pick=new ActionFormData().title("大型壺から取り出す").body("取り出すスロットを選んでください。");
  for(const entry of choices)pick.button(vesselSlotLabel(entry.slot,entry.index));
  pick.button("戻る");
  let selected;try{selected=await pick.show(player);}catch{return;}
  if(block.typeId!=="tfc:large_vessel"){player.sendMessage("§e大型壺が破壊されたため操作を中止しました。");return;}
  if(selected.canceled||selected.selection>=choices.length)return;
  const chosen=choices[selected.selection],removed=removeLargeVesselItem(state,chosen.index);
  if(!removed.ok)return;
  if(!writeWorldState(key,removed.state)){player.sendMessage("§c壺の状態を保存できませんでした。");return;}
  try{
   const stack=new ItemStack(removed.item.id,removed.item.amount);
   const lore=FOOD_DECAY_PROFILES[removed.item.id]!==undefined
    ?writeStackFreshness(removed.item.lore??[],removed.item.freshness??100,system.currentTick)
    :(removed.item.lore??[]);
   if(lore.length)stack.setLore(lore);
   if(!deliverBarrelStack(player,stack)){
    if(!writeWorldState(key,state))console.warn("[TFC-Bedrook] large vessel extraction rollback failed:",key);
    player.sendMessage("§c搬出に失敗しました。食品は大型壺に戻しました。");return;
   }
   player.sendMessage("§a"+(ITEM_LABELS[removed.item.id]??removed.item.id)+"を取り出しました。");
  }catch(error){writeWorldState(key,state);player.sendMessage("§c取り出しに失敗しました。壺の内容を復元しました。");console.warn("[TFC-Bedrook] large vessel extraction:",error);}
  return;
 }
 if(response.selection===2){sealLargeVesselWithClaySeal(player,block);return;}
}
async function shapePottery(player){
 const choices=[
  {name:"土器",amount:4,id:"tfc:clay_vessel"},
  {name:"インゴット鋳型",amount:8,id:"tfc:unfired_ingot_mold"},
  {name:"るつぼ",amount:8,id:"tfc:unfired_crucible"},
  {name:"大型食品壺",amount:5,id:"tfc:unfired_large_vessel"},
  {name:"小型食品壺",amount:5,id:"tfc:unfired_small_vessel"}
 ];
 const form=new ActionFormData().title("粘土成形").body("粘土玉を使って未焼成の陶器を成形します。\n\n土器: 4個\nインゴット鋳型: 8個\nるつぼ: 8個\n大型食品壺: 5個\n小型食品壺: 5個\n\n成形後はPit Kilnで焼成してください。");
 for(const choice of choices)form.button(choice.name+"を成形（粘土玉×"+choice.amount+"）");
 form.button("閉じる");
 let response;try{response=await form.show(player);}catch{return;}
 if(response.canceled||response.selection>=choices.length)return;
 const choice=choices[response.selection];
 if(count(player,"minecraft:clay_ball")<choice.amount){player.sendMessage("§c粘土玉が不足しています。必要数: "+choice.amount);return;}
 if(!take(player,"minecraft:clay_ball",choice.amount)){player.sendMessage("§c粘土玉を取り出せませんでした。");return;}
 if(!give(player,choice.id,1)){give(player,"minecraft:clay_ball",choice.amount);player.sendMessage("§c成形品を渡せませんでした。粘土玉を返却しました。");return;}recordAchievement(player,"story.knap_clay");player.sendMessage("§a"+choice.name+"を成形しました。Pit Kilnで焼成できます。");
}
async function crucibleStation(player,block,state){
 const key=posKey(block,"crucible_charge"),loaded=inspectCrucible(world,block.dimension.id,block.location);
 const amount=loaded.ok?Object.values(loaded.state.components).reduce((sum,n)=>sum+n,0):0;
 const body="§7新方式：個別鋳型・溶融金属の永続保存\nるつぼ内: "+amount.toFixed(1)+" mB\n金属温度: "+Math.floor(loaded.ok?loaded.state.temperatureC:20)+"°C\n設備温度: "+Math.floor(state.temperatureC)+"°C\n\n手持ちの加熱済みインゴットを投入し、焼成済み鋳型へ注湯します。鋳型は1個ずつ状態を保持します。\n\n旧式の投入データは別領域に保存されたままです。";
 const form=new ActionFormData().title("るつぼ｜溶融・鋳造").body(body)
  .button("手持ちの加熱インゴットを投入")
  .button("手持ちの焼成済み鋳型に注湯")
  .button("手持ちの鋳型を冷却")
  .button("冷却済み鋳型から取り出す")
  .button("旧式るつぼUI（旧保存データ）")
  .button("閉じる");
 let response;try{response=await form.show(player);}catch(error){player.sendMessage("§cるつぼUIを開けませんでした。");return;}
 if(response.canceled||response.selection===5)return;
 if(response.selection===4){await legacyCrucibleStation(player,block,state);return;}
 const container=inv(player);if(!container){player.sendMessage("§cインベントリを開けません。");return;}
 const slot=player.selectedSlotIndex,stack=container.getItem(slot);
 if(response.selection===0){
  const result=addHeldHeatedIngotToCrucible(world,block.dimension.id,block.location,stack);
  if(!result.ok){player.sendMessage("§c投入できません: "+result.reason+(result.requiredTemperatureC?"（必要 "+result.requiredTemperatureC+"°C）":""));return;}
  if(stack.amount<=1)container.setItem(slot,undefined);else{stack.amount-=1;container.setItem(slot,stack);}
  player.sendMessage("§a"+result.consumedItemId.replace("tfc:heated_","").replace("_ingot","")+"を100 mB投入しました。");return;
 }
 if(stack?.typeId!=="tfc:fired_ingot_mold"){player.sendMessage("§c手持ちに焼成済みインゴット鋳型が必要です。");return;}
  if(stack.amount!==1){player.sendMessage("§e古いワールドの複数個スタックです。鋳型を1個ずつに分けてから操作してください。");return;}
 if(response.selection===1){
  const result=pourHeldMold(world,block.dimension.id,block.location,stack,100,100,system.currentTick);
  if(!result.ok){player.sendMessage("§c注湯できません: "+result.reason);return;}
  container.setItem(slot,stack);player.sendMessage("§a鋳型に溶融金属を注ぎました。冷却してください。");return;
 }
 if(response.selection===2){
  const result=coolHeldMold(stack,system.currentTick,20);
  if(result.ok){
   container.setItem(slot,stack);
   player.sendMessage("§b鋳型の金属が凝固温度まで冷却されました。取り出せます。");return;
  }
  if(result.reason==="cooling_in_progress"){
   container.setItem(slot,stack);
   player.sendMessage("§e鋳型を冷却中: "+Math.floor(result.temperatureC)+"°C / 凝固温度 "+Math.floor(result.requiredTemperatureC)+"°C / 残り約 "+result.remainingTicksEstimate+" tick。時間経過後に再確認してください。");return;
  }
  player.sendMessage("§c冷却できません: "+result.reason);return;
 }
 if(response.selection===3){
  const result=extractHeldMold(stack,ItemStack,system.currentTick);
  if(!result.ok){player.sendMessage("§c取り出せません: "+result.reason);return;}
  container.setItem(slot,stack);
  const rest=container.addItem(result.outputStack);if(rest)player.dimension.spawnItem(rest,player.location);
  
  player.sendMessage("§a鋳造品を取り出しました: "+result.itemId);return;
 }
}
async function legacyCrucibleStation(player,block,state){
 const key=posKey(block,"crucible_charge"),recipes=getStationRecipes("crucible");
 const copperRecipe=recipes.find(recipe=>recipe.outputs["tfc:heated_copper_ingot"]);
 const tinRecipe=recipes.find(recipe=>recipe.outputs["tfc:heated_tin_ingot"]);
 const bronzeRecipe=recipes.find(recipe=>recipe.alloyId==="bronze");
 if(!copperRecipe||!tinRecipe||!bronzeRecipe){player.sendMessage("§cるつぼの加工レシピが登録されていません。");return;}
 const metalIds=Object.keys(bronzeRecipe.metalInputs??{});
 if(metalIds.length!==2){player.sendMessage("§cるつぼの合金レシピは2種類の金属成分を必要とします。");return;}
 const firstMetal=metalIds[0],secondMetal=metalIds[1];
 const firstItemId="tfc:"+firstMetal+"_ingot",secondItemId="tfc:"+secondMetal+"_ingot";
 const saved=readWorldState(key,{[firstMetal]:0,[secondMetal]:0});
 const firstAmount=Math.max(0,Math.floor(Number(saved[firstMetal])||0)),secondAmount=Math.max(0,Math.floor(Number(saved[secondMetal])||0));
 const total=firstAmount+secondAmount;
 const valid=findMatchingAlloys({[firstMetal]:firstAmount,[secondMetal]:secondAmount},{recipes:[{id:bronzeRecipe.alloyId,components:bronzeRecipe.alloyComponents}]}).includes(bronzeRecipe.alloyId);
 const firstRange=bronzeRecipe.alloyComponents[firstMetal],secondRange=bronzeRecipe.alloyComponents[secondMetal];
 const copperOreAmount=Object.entries(copperRecipe.inputs).find(([id])=>id.endsWith("_ore"))?.[1]??0,tinOreAmount=Object.entries(tinRecipe.inputs).find(([id])=>id.endsWith("_ore"))?.[1]??0;
 const body="§7るつぼ温度: "+Math.floor(state.temperatureC)+"°C\n§7燃料残り: "+Math.ceil(state.burnTicks/20)+"秒\n\n投入済み合金材料\n"+(ITEM_LABELS[firstItemId]??firstItemId)+": "+firstAmount+" / "+(ITEM_LABELS[secondItemId]??secondItemId)+": "+secondAmount+"\n配合: "+(total?Math.round(firstAmount/total*100)+"% / "+Math.round(secondAmount/total*100)+"%":"未投入")+"\n青銅判定: "+(valid?"§a配合範囲内":"§e未成立")+"\n必要配合: "+(ITEM_LABELS[firstItemId]??firstMetal)+" "+Math.round(firstRange[0]*100)+"〜"+Math.round(firstRange[1]*100)+"% / "+(ITEM_LABELS[secondItemId]??secondMetal)+" "+Math.round(secondRange[0]*100)+"〜"+Math.round(secondRange[1]*100)+"%\n\n鉱石鋳造・合金配合は登録済み加工レシピを参照します。";
 const form=new ActionFormData().title("Crucible｜投入・配合・鋳造").body(body)
 .button("銅鉱石×"+copperOreAmount+"を溶融・鋳造")
 .button("錫鉱石×"+tinOreAmount+"を溶融・鋳造")
 .button((ITEM_LABELS[firstItemId]??firstItemId)+"を1個投入（合金用）")
 .button((ITEM_LABELS[secondItemId]??secondItemId)+"を1個投入（合金用）")
 .button("配合を確認して青銅を鋳造")
 .button("投入金属を取り出す")
 .button("閉じる");
 let response;try{response=await form.show(player);}catch{player.sendMessage("§cるつぼUIを開けませんでした。");return;}
 if(response.canceled||response.selection===6)return;
 if(response.selection===0||response.selection===1){
  const recipe=response.selection===0?copperRecipe:tinRecipe;
  const oreId=Object.keys(recipe.inputs).find(id=>id.endsWith("_ore"));
  const outputId=Object.keys(recipe.outputs).find(id=>id.startsWith("tfc:heated_"));
  const moldId=Object.keys(recipe.inputs).find(id=>id.endsWith("_ingot_mold"));
  const oreAmount=recipe.inputs[oreId]??0,moldAmount=moldId?recipe.inputs[moldId]:0;
  const name=response.selection===0?"銅":"錫";
  if(!oreId||!outputId||!canProcessAtTemperature(state,recipe.minimumTemperatureC)){player.sendMessage("§c"+name+"の鋳造には"+recipe.minimumTemperatureC+"°C以上が必要です。");return;}
  if(count(player,oreId)<oreAmount||(moldId&&count(player,moldId)<moldAmount)){player.sendMessage("§c"+name+"鉱石×"+oreAmount+"と焼成済み鋳型×"+moldAmount+"が必要です。");return;}
  if(!take(player,oreId,oreAmount)){player.sendMessage("§c鉱石を取り出せませんでした。");return;}
  if(moldId&&moldAmount&&!take(player,moldId,moldAmount)){give(player,oreId,oreAmount);player.sendMessage("§c鋳型を取り出せませんでした。鉱石を返却しました。");return;}
  for(const [id,amount] of Object.entries(recipe.outputs))give(player,id,amount);
  player.sendMessage("§a"+name+"を溶融・鋳造しました。加熱インゴットと鋳型を回収してください。");return;
 }
 if(response.selection===2||response.selection===3){
  const metalId=response.selection===2?firstMetal:secondMetal,itemId=response.selection===2?firstItemId:secondItemId;
  if(!take(player,itemId,1)){player.sendMessage("§c"+(ITEM_LABELS[itemId]??itemId)+"がありません。");return;}
  const next={...saved,[metalId]:(response.selection===2?firstAmount:secondAmount)+1};
  if(!writeWorldState(key,next)){give(player,itemId,1);player.sendMessage("§c投入状態を保存できませんでした。材料を返却しました。");return;}
  player.sendMessage("§a"+(ITEM_LABELS[itemId]??itemId)+"をるつぼへ投入しました。");return;
 }
 if(response.selection===5){
  if(total===0){player.sendMessage("§eるつぼは空です。");return;}
  if(!writeWorldState(key,{[firstMetal]:0,[secondMetal]:0})){player.sendMessage("§cるつぼの状態を保存できませんでした。金属はるつぼ内に保持されています。");return;}
  give(player,firstItemId,firstAmount);give(player,secondItemId,secondAmount);player.sendMessage("§a投入金属をインベントリへ戻しました。");return;
 }
 if(!valid){player.sendMessage("§c青銅の配合範囲外です。必要配合: "+Math.round(firstRange[0]*100)+"〜"+Math.round(firstRange[1]*100)+"% / "+Math.round(secondRange[0]*100)+"〜"+Math.round(secondRange[1]*100)+"%。");return;}
 if(!canProcessAtTemperature(state,bronzeRecipe.minimumTemperatureC)){player.sendMessage("§c青銅の溶融には"+bronzeRecipe.minimumTemperatureC+"°C以上が必要です。");return;}
 const moldId=Object.keys(bronzeRecipe.inputs).find(id=>id.endsWith("_ingot_mold")),moldAmount=moldId?bronzeRecipe.inputs[moldId]:0;
 if(!moldId||!moldAmount||!take(player,moldId,moldAmount)){player.sendMessage("§c焼成済みインゴット鋳型が必要です。");return;}
 if(!writeWorldState(key,{[firstMetal]:0,[secondMetal]:0})){give(player,moldId,moldAmount);player.sendMessage("§c配合状態を更新できませんでした。鋳型を返却しました。");return;}
 for(const [id,amount] of Object.entries(bronzeRecipe.outputs))give(player,id,amount);
 player.sendMessage("§a青銅を鋳造しました。加熱済みインゴットと鋳型を回収してください。");
}
function hasActiveSmokeSource(block){
 const l=block.location,offsets=[[0,-1,0],[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]];
 for(const [dx,dy,dz] of offsets){
  try{
   const source=block.dimension.getBlock({x:l.x+dx,y:l.y+dy,z:l.z+dz});
   if(source?.typeId!=="tfc:firepit")continue;
   const fire=createFireState(readWorldState(posKey(source,"fire"),{}));
   if(fire.burnTicks>0&&fire.temperatureC>=80)return true;
  }catch{}
 }
 return false;
}
function composterAverageRainfallMm(biomeId){return getBiomeAverageRainfallMm(biomeId);}
function composterEnvironment(block){
 let biomeId="minecraft:plains";
 try{biomeId=block.dimension.getBiome(block.location).id;}catch{}
 let adjacentComposters=0;
 for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
  try{if(block.dimension.getBlock({x:block.location.x+dx,y:block.location.y,z:block.location.z+dz})?.typeId==="tfc:composter")adjacentComposters++;}catch{}
 }
 return{averageRainfallMm:composterAverageRainfallMm(biomeId),adjacentComposters};
}
function syncComposterBlockState(block,state){
 try{
  const type=state.rotten?"rotten":state.ready?"ready":"normal";
  block.setPermutation(block.permutation.withState("tfc:stage",getComposterStage(state)).withState("tfc:type",type));
 }catch(error){console.warn("[TFC-Bedrook] composter visual state update failed:",error);}
}
function composterTick(block){
 try{
  const key=posKey(block,"composter"),now=world.getAbsoluteTime();
  let state=readWorldState(key,null);
  if(!state){writeWorldState(key,createComposterState({lastUpdateTick:now}));return;}
  const environment=composterEnvironment(block);
  const next=advanceComposterState(state,{nowTick:now,...environment});
  if(next.ready!==state.ready)writeWorldState(key,next);
  syncComposterBlockState(block,next);
 }catch(error){console.warn("[TFC-Bedrook] composter tick failed:",error);}
}
async function composterStation(player,block){
 const key=posKey(block,"composter");let now=world.getAbsoluteTime(),environment=composterEnvironment(block);
 let state=readWorldState(key,null)??createComposterState({lastUpdateTick:now});
 state=advanceComposterState(state,{nowTick:now,...environment});
 if(!writeWorldState(key,state)){player.sendMessage("§cコンポスター状態を保存できませんでした。");return;}
 const readyTicks=calculateComposterReadyTicks(environment),elapsed=Math.max(0,now-state.lastUpdateTick);
 const full=state.green>=16&&state.brown>=16;
 const progress=state.rotten?0:state.ready?100:full?Math.min(99,Math.floor(elapsed/readyTicks*100)):0;
 const status=state.rotten?"§c腐敗":state.ready?"§a熟成完了":state.green===16&&state.brown===16?"§e熟成中":"§7素材投入待ち";
 const form=new ActionFormData().title("コンポスター").body(
  status+"\n緑素材: "+state.green+" / 16\n茶素材: "+state.brown+" / 16\n熟成進捗: "+progress+"%\n必要時間: 約"+Math.ceil(readyTicks/24000)+"日"+
  (environment.adjacentComposters?"\n隣接コンポスター: "+environment.adjacentComposters+"（熟成速度低下）":"")+
  "\n\n緑素材・茶素材をそれぞれ最大16単位まで投入します。骨・骨粉・肉類は腐敗の原因になります。"
 ).button("手持ち素材を投入").button("堆肥を取り出す").button("閉じる");
 let response;try{response=await form.show(player);}catch{player.sendMessage("§cコンポスターUIを開けませんでした。");return;}
 if(response.canceled||response.selection===2)return;
 const currentBlock=block.dimension.getBlock(block.location);
 if(currentBlock?.typeId!=="tfc:composter"){player.sendMessage("§eコンポスターが見つかりません。");return;}
 block=currentBlock;
 now=world.getAbsoluteTime();
 environment=composterEnvironment(block);
 state=readWorldState(key,null)??createComposterState({lastUpdateTick:now});
 state=advanceComposterState(state,{nowTick:now,...environment});
 if(!writeWorldState(key,state)){player.sendMessage("§cコンポスター状態を再読み込みできませんでした。");return;}
 syncComposterBlockState(block,state);
 if(response.selection===0){
  const held=inv(player)?.getItem(player.selectedSlotIndex);
  if(!held){player.sendMessage("§e投入する素材を手に持ってください。");return;}
  const itemRotten=readStackFreshness(held.getLore?.()??[]).freshness<=0;
  const input=classifyCompostInput(held.typeId,{itemRotten});
  if(input.type==="none"){player.sendMessage("§eこのアイテムは堆肥素材ではありません。");return;}
  const result=addCompostInput(state,held.typeId,{itemRotten,nowTick:now});
  if(!result.accepted){player.sendMessage(result.reason==="full"?"§eその素材は既に最大量です。":"§c腐敗したコンポスターには追加投入できません。");return;}
  if(!take(player,held.typeId,1)){player.sendMessage("§c素材を取り出せませんでした。");return;}
  if(!writeWorldState(key,result.state)){const refunded=give(player,held.typeId,1);player.sendMessage(refunded?"§c状態保存に失敗したため素材を返却しました。":"§c状態保存と素材返却に失敗しました。管理者に報告してください。");return;}
  syncComposterBlockState(block,result.state);
  player.sendMessage(input.type==="poison"?"§c有害素材が混入し、堆肥が腐敗しました。":"§a素材を投入しました。緑 "+result.state.green+"/16・茶 "+result.state.brown+"/16");
  return;
 }
 if(response.selection===1){
  const output=extractComposterOutput(state);
  if(!output.amount||!output.itemId){player.sendMessage("§eまだ回収できる堆肥はありません。緑・茶素材を各16まで投入してください。");return;}
  if(!writeWorldState(key,createComposterState({lastUpdateTick:now}))){player.sendMessage("§c状態をリセットできませんでした。回収を中止しました。");return;}
  syncComposterBlockState(block,createComposterState({lastUpdateTick:now}));
  try{
   const dropped=block.dimension.spawnItem(createOutputStack(output.itemId,output.amount),{x:block.location.x,y:block.location.y+1,z:block.location.z});
   if(!dropped){if(!writeWorldState(key,state))console.warn("[TFC-Bedrook] composter output rollback failed:",key);syncComposterBlockState(block,state);player.sendMessage("§c完成品を生成できなかったため、堆肥の状態を復元しました。");return;}
   if(output.itemId==="tfc:compost")recordAchievement(player,"world.compost");
   player.sendMessage("§a"+(output.itemId==="tfc:compost"?"堆肥":"腐敗堆肥")+"を "+output.amount+" 個回収しました。");
  }catch(error){if(!writeWorldState(key,state))console.warn("[TFC-Bedrook] composter output rollback failed:",key);syncComposterBlockState(block,state);player.sendMessage("§c回収に失敗したためコンポスター状態を復元しました。");}
 }
}
const BARREL_FLUID_VESSELS=Object.freeze({
 "tfc:water_vessel":{fluidId:"tfc:water",defaultAmount:500,emptyItem:"tfc:fired_vessel"},
 "tfc:salt_water_vessel":{fluidId:"tfc:salt_water",defaultAmount:900,emptyItem:"tfc:fired_vessel"},
 "tfc:brine_vessel":{fluidId:"tfc:brine",defaultAmount:1000,emptyItem:"tfc:fired_vessel"},
 "tfc:vinegar_vessel":{fluidId:"tfc:vinegar",defaultAmount:100,emptyItem:"tfc:fired_vessel"},
 "tfc:milk_bottle":{fluidId:"tfc:milk",defaultAmount:900,emptyItem:"minecraft:glass_bottle"},
 "tfc:milk_vinegar_vessel":{fluidId:"tfc:milk_vinegar",defaultAmount:1000,emptyItem:"tfc:fired_vessel"},
 "tfc:curdled_milk_vessel":{fluidId:"tfc:curdled_milk",defaultAmount:1000,emptyItem:"tfc:fired_vessel"},
 "tfc:tannin_vessel":{fluidId:"tfc:tannin",defaultAmount:1000,emptyItem:"tfc:fired_vessel"}
});
const BARREL_TRAIT_MARKER="§0TFCBARRELTRAITS:";
function readBarrelTraits(lore=[]){
 const line=(Array.isArray(lore)?lore:[]).find(value=>typeof value==="string"&&value.startsWith(BARREL_TRAIT_MARKER));
 if(!line)return[];
 try{const parsed=JSON.parse(line.slice(BARREL_TRAIT_MARKER.length));return Array.isArray(parsed)?parsed.filter(x=>typeof x==="string").slice(0,16):[];}catch{return[];}
}
function writeBarrelTraits(lore=[],traits=[]){
 const base=(Array.isArray(lore)?lore:[]).filter(line=>typeof line==="string"&&!line.startsWith(BARREL_TRAIT_MARKER));
 return traits.length?[...base,BARREL_TRAIT_MARKER+JSON.stringify(traits)]:base;
}
async function largeVesselInteract(player,block){
 if(!player||!block)return;
 return runContainerInteraction(largeVesselKey(block),player,()=>largeVesselInteractUnlocked(player,block));
}
function barrelKey(block){return posKey(block,"barrel");}
function advanceBarrelFoodFreshness(state,block,nowTick){
 let changed=false;
 const temperatureC=temperatureAt(block.dimension,block.location);
 for(const item of [state.item,state.output]){
  if(!item||FOOD_DECAY_PROFILES[item.id]===undefined)continue;
  const lastTick=item.freshnessTick===null||item.freshnessTick===undefined?NaN:Number(item.freshnessTick);
  if(!Number.isFinite(lastTick)||lastTick<0){item.freshnessTick=nowTick;changed=true;continue;}
  if(nowTick<=lastTick)continue;
  const lore=writeStackFreshness(writeBarrelTraits([],item.traits),item.freshness,lastTick);
  const result=advanceStackFreshness(lore,nowTick,{temperatureC,baseDecayPerHour:FOOD_DECAY_PROFILES[item.id]*(state.sealed?0.5:1)});
  item.freshness=result.food.freshness;
  item.freshnessTick=nowTick;
  changed=true;
 }
 return changed;
}
function barrelTick(block){
 try{
  const key=barrelKey(block);
  if(containerInteractionLocks.has(key))return;
  const now=world.getAbsoluteTime(),state=createBarrelState(readWorldState(key,{}));
  const freshnessChanged=advanceBarrelFoodFreshness(state,block,now);
  const next=state.job?advanceBarrelState(state,now):state;
  if(freshnessChanged||next.job!==state.job)writeWorldState(key,next);
 }catch(error){console.warn("[TFC-Bedrook] barrel tick failed:",error);}
}
function barrelFluidVesselFor(fluidId){
 return fluidId==="tfc:water"?"tfc:water_vessel":
  fluidId==="tfc:salt_water"?"tfc:salt_water_vessel":
  fluidId==="tfc:brine"?"tfc:brine_vessel":
  fluidId==="tfc:vinegar"?"tfc:vinegar_vessel":
  fluidId==="tfc:milk"?"tfc:milk_bottle":
  fluidId==="tfc:milk_vinegar"?"tfc:milk_vinegar_vessel":
  fluidId==="tfc:curdled_milk"?"tfc:curdled_milk_vessel":
  fluidId==="tfc:tannin"?"tfc:tannin_vessel":null;
}
function deliverBarrelStack(player,stack){
 const container=inv(player);if(!container||!stack)return false;
 // Do not merge metadata-bearing food into an existing stack: lore carries freshness and preservation traits.
 for(let slot=0;slot<container.size;slot++){
  let current;try{current=container.getItem(slot);}catch(error){console.warn("[TFC-Bedrook] barrel inventory read failed:",error);return false;}
  if(current)continue;
  try{
   container.setItem(slot,stack);
   const saved=container.getItem(slot);
   if(saved?.typeId===stack.typeId&&saved.amount===stack.amount)return true;
   console.warn("[TFC-Bedrook] barrel item delivery could not be verified:",stack.typeId,slot);
   return false;
  }catch(error){console.warn("[TFC-Bedrook] barrel inventory write failed:",stack.typeId,error);return false;}
 }
 try{return Boolean(player.dimension.spawnItem(stack,player.location));}
 catch(error){console.warn("[TFC-Bedrook] barrel item drop failed:",stack.typeId,error);return false;}
}
async function barrelInteractUnlocked(player,block){
 if(!player||!block)return;
 const key=barrelKey(block),now=world.getAbsoluteTime();
 let state=advanceBarrelState(createBarrelState(readWorldState(key,{})),now);
 advanceBarrelFoodFreshness(state,block,now);
 if(!writeWorldState(key,state)){player.sendMessage("§c樽の状態を読み込めませんでした。");return;}
 const remaining=state.job?Math.max(0,state.job.endsAtTick-now):0;
 const recipe=state.job?.recipeId??null;
 const itemLine=state.item?(ITEM_LABELS[state.item.id]??state.item.id)+" ×"+state.item.amount+"（"+state.item.traits.join("・")+"）":"なし";
 const outputLine=state.output?(ITEM_LABELS[state.output.id]??state.output.id)+" ×"+state.output.amount:"なし";
 const fluidLine=state.fluidId?state.fluidId+" "+state.fluidAmount+" mB":"なし";
 const brineHint=state.fluidId==="tfc:salt_water"?"\nブライン生成には酢 "+(state.fluidAmount%9===0?state.fluidAmount/9+" mB":"海水量を9の倍数に調整") +" が必要です。":state.fluidId==="tfc:vinegar"?"\nブライン生成には海水 "+(state.fluidAmount*9)+" mB が必要です。":"";
 const body="内容物: "+itemLine+"\n液体: "+fluidLine+brineHint+"\n封印: "+(state.sealed?"§b封印中":"§e開封中")+"\n加工結果: "+outputLine+
  (state.job?"\n\n§e加工中: "+recipe+"\n残り: "+Math.ceil(remaining/1200)+"時間":"")+
  "\n\n塩漬け・酢漬け・酢中保存は各3時間、ジュート・砂糖・タンニン・パピルス加工は6時間、凝乳は12時間、チーズは24時間が基準です。";
 const form=new ActionFormData().title("TFC 樽").body(body)
  .button("手持ちアイテムを投入")
  .button("液体入り土器を投入")
  .button(state.sealed?"封印を開く":"樽を封印")
  .button("密封加工を開始")
  .button("完成品を回収")
  .button("投入した材料を取り出す")
  .button("残った液体を回収")
  .button("閉じる");
 let response;try{response=await form.show(player);}catch{player.sendMessage("§c樽の画面を開けませんでした。");return;}
 if(block.typeId!=="tfc:barrel"){player.sendMessage("§e樽が破壊されたため操作を中止しました。");return;}
 if(response.canceled||response.selection===7)return;
 if(response.selection===0){
  const held=inv(player)?.getItem(player.selectedSlotIndex);
  if(!held){player.sendMessage("§e加工材料を手に持ってください。");return;}
  if(BARREL_FLUID_VESSELS[held.typeId]){player.sendMessage("§e液体入り土器は「液体入り土器を投入」から入れてください。");return;}
  const lore=held.getLore?.()??[];
  const result=addBarrelItem(state,{id:held.typeId,amount:1,traits:readBarrelTraits(lore),freshness:readStackFreshness(lore).freshness,freshnessTick:now});
  if(!result.ok){player.sendMessage("§c投入できません: "+result.reason);return;}
  if(!writeWorldState(key,result.state)){player.sendMessage("§c樽の保存に失敗しました。");return;}
  if(!take(player,held.typeId,1)){writeWorldState(key,state);player.sendMessage("§c材料を取り出せず投入を取り消しました。");return;}
  player.sendMessage("§a樽に材料を投入しました。");return;
 }
 if(response.selection===1){
  const held=inv(player)?.getItem(player.selectedSlotIndex),profile=BARREL_FLUID_VESSELS[held?.typeId];
  if(!held||!profile){player.sendMessage("§e水・海水・塩水・酢のいずれかが入った土器を手に持ってください。");return;}
  const available=Number(held.getDynamicProperty("tfc:fluid_amount")??profile.defaultAmount);
  let amount=available;
  if(available>1){
   const amountForm=new ModalFormData().title("液体の投入量").slider("樽に投入する量 (mB)",1,available,{valueStep:1,defaultValue:available});
   let amountResponse;try{amountResponse=await amountForm.show(player);}catch{player.sendMessage("§c投入量を選択できませんでした。");return;}
   if(block.typeId!=="tfc:barrel"){player.sendMessage("§e樽が破壊されたため操作を中止しました。");return;}
   if(!amountResponse||amountResponse.canceled)return;
   amount=Math.floor(Number(amountResponse.formValues?.[0]));
  }
  const container=inv(player),heldSlot=player.selectedSlotIndex,currentHeld=container?.getItem(heldSlot);
  if(currentHeld?.typeId!==held.typeId){player.sendMessage("§c液体入り土器が手元からなくなりました。");return;}
  const currentAvailable=Number(currentHeld.getDynamicProperty("tfc:fluid_amount")??profile.defaultAmount);
  if(currentAvailable!==available||!Number.isInteger(amount)||amount<1||amount>currentAvailable){player.sendMessage("§c投入量が不正です。");return;}
  const result=addBarrelFluid(state,profile.fluidId,amount);
  if(!result.ok){player.sendMessage(result.reason==="ratio"?"§eブラインは海水9に対して酢1の比率で混合してください。":"§c液体を投入できません: "+result.reason);return;}
  if(!writeWorldState(key,result.state)){player.sendMessage("§c樽の保存に失敗しました。");return;}
  const consumedAmount=result.remainingAmount===undefined?amount:amount-result.remainingAmount;
  const remaining=currentAvailable-consumedAmount;
  try{
   container.setItem(heldSlot,remaining>0?(()=>{const partial=createOutputStack(held.typeId,1);partial.setDynamicProperty("tfc:fluid_amount",remaining);return partial;})():createOutputStack(profile.emptyItem??"tfc:fired_vessel",1));
  }catch(error){writeWorldState(key,state);player.sendMessage("§c土器を更新できなかったため投入を取り消しました。");return;}
  player.sendMessage(result.mixed?(result.state.fluidId==="tfc:brine"?"§b海水と酢を混合し、ブライン "+result.state.fluidAmount+" mB を作りました。":"§b牛乳と酢を混合し、乳酢 "+result.state.fluidAmount+" mB を作りました。"):"§b液体を "+amount+" mB 投入しました。"+(remaining>0?"残量 "+remaining+" mB の土器が戻りました。":"空の土器が戻りました。"));return;
 }
 if(response.selection===2){
  if(state.job){player.sendMessage("§c加工中は封印を変更できません。");return;}
  const toggled=toggleBarrelSeal(state);
  if(!writeWorldState(key,toggled.state)){player.sendMessage("§c封印状態を保存できませんでした。");return;}
  player.sendMessage(toggled.state.sealed?"§b樽を封印しました。":"§e樽を開封しました。");return;
 }
 if(response.selection===3){
  const started=startBarrelJob(state,now);
  if(!started.ok){player.sendMessage("§c加工を開始できません: "+started.reason);return;}
  if(!writeWorldState(key,started.state)){player.sendMessage("§c加工状態を保存できませんでした。");return;}
  player.sendMessage("§a密封加工を開始しました: "+started.recipe.id+"（"+Math.ceil(started.recipe.durationTicks/20)+"秒）");return;
 }
 if(response.selection===4){
  if(!state.output){player.sendMessage("§e回収できる完成品はありません。");return;}
  const collected=collectBarrelOutput(state);
  if(!collected.ok)return;
  if(!writeWorldState(key,collected.state)){player.sendMessage("§c樽の状態を保存できませんでした。");return;}
  try{
   const stack=createOutputStack(collected.output.id,collected.output.amount);
   let lore=collected.output.id in FOOD_DECAY_PROFILES?writeStackFreshness([],collected.output.freshness,system.currentTick):[];
   lore=writeBarrelTraits(lore,collected.output.traits);
   if(lore.length)stack.setLore(lore);
   if(!deliverBarrelStack(player,stack)){writeWorldState(key,state);player.sendMessage("§c所持品に空きがないか、搬出に失敗しました。完成品は樽に戻しました。");return;}
   player.sendMessage("§a"+(ITEM_LABELS[collected.output.id]??collected.output.id)+"を回収しました。");
  }catch(error){writeWorldState(key,state);player.sendMessage("§c回収に失敗しました。状態を復元しました。");console.warn("[TFC-Bedrook] barrel output:",error);}
  return;
 }
 if(response.selection===5){
  const removed=removeBarrelItem(state);
  if(!removed.ok){player.sendMessage("§e材料を取り出せません: "+removed.reason);return;}
  if(!writeWorldState(key,removed.state)){player.sendMessage("§c樽の状態を保存できませんでした。");return;}
  try{
   const stack=createOutputStack(removed.item.id,removed.item.amount);
   let lore=removed.item.id in FOOD_DECAY_PROFILES?writeStackFreshness([],removed.item.freshness,system.currentTick):[];
   lore=writeBarrelTraits(lore,removed.item.traits);
   if(lore.length)stack.setLore(lore);
   if(!deliverBarrelStack(player,stack)){writeWorldState(key,state);player.sendMessage("§c搬出に失敗しました。材料は樽に戻しました。");return;}
   player.sendMessage("§a投入材料を取り出しました。");
  }catch(error){writeWorldState(key,state);player.sendMessage("§c材料の回収に失敗しました。");}
  return;
 }
 if(response.selection===6){
  const extracted=collectBarrelFluid(state);
  if(!extracted.ok){player.sendMessage("§e回収できる液体がありません。封印を開いてください。");return;}
  const vesselId=barrelFluidVesselFor(extracted.fluid.id);
  if(!vesselId){player.sendMessage("§cこの液体を入れる土器がありません: "+extracted.fluid.id);return;}
  if(!writeWorldState(key,extracted.state)){player.sendMessage("§c樽の状態を保存できませんでした。");return;}
  try{
   const vessel=createOutputStack(vesselId,1);vessel.setDynamicProperty("tfc:fluid_amount",extracted.fluid.amount);
   if(!deliverBarrelStack(player,vessel)){writeWorldState(key,state);player.sendMessage("§c液体の搬出に失敗しました。樽に戻しました。");return;}
   player.sendMessage("§b液体 "+extracted.fluid.amount+" mB を回収しました。");
  }catch(error){writeWorldState(key,state);player.sendMessage("§c液体回収に失敗しました。状態を復元しました。");}
 }
}
async function barrelInteract(player,block){
 if(!player||!block)return;
 return runContainerInteraction(barrelKey(block),player,()=>barrelInteractUnlocked(player,block));
}
function dropBarrelContents(block){
 if(!block)return;
 const key=barrelKey(block),raw=readWorldState(key,{}),state=createBarrelState(raw);
 try{
  if((raw?.item&&!state.item)||(raw?.output&&!state.output)
   ||(raw?.fluidAmount>0&&state.fluidAmount<=0)
   ||(state.fluidAmount>0&&!barrelFluidVesselFor(state.fluidId))
   ||state.job){
   console.warn("[TFC-Bedrook] barrel contains unrecognized or active saved state; refusing to clear:",key);
   return;
  }
  const descriptors=[];
  for(const [suffix,item] of [["item",state.item],["output",state.output]]){
   if(!item)continue;
   const stack=createOutputStack(item.id,item.amount);
   const lore=writeBarrelTraits(item.id in FOOD_DECAY_PROFILES?writeStackFreshness([],item.freshness,system.currentTick):[],item.traits);
   if(lore.length)stack.setLore(lore);
   descriptors.push({suffix,stack});
  }
  const vesselId=barrelFluidVesselFor(state.fluidId);
  if(vesselId&&state.fluidAmount>0){
   const vessel=createOutputStack(vesselId,1);
   vessel.setDynamicProperty("tfc:fluid_amount",state.fluidAmount);
   descriptors.push({suffix:"fluid",stack:vessel});
  }
  if(!enqueueContainerDropBatch(block,key,raw,descriptors)){
   console.warn("[TFC-Bedrook] barrel recovery batch was not committed; saved contents retained:",key);
  }
 }catch(error){console.warn("[TFC-Bedrook] barrel contents recovery failed:",error);}
}
async function station(player,id,block){
 if(id==="composter"){await composterStation(player,block);return;}
 const recipes=getStationRecipes(id);if(!recipes.length)return;
 const key=stationJobKey(block),existing=readWorldState(key,null);
 if(existing&&["running","ready_to_claim","delivering"].includes(existing.status)){
  const remaining=Math.max(0,existing.endsAt-Date.now());
  if(remaining<=0){const completed=completeStationJob(key,block.dimension,block.location);player.sendMessage(completed?"§a保存されていた加工が完了しました。完成品は設備の場所に出ました。":"§e加工時間は終了していますが、完成品をまだ搬出できません。後で再試行します。");return;}
  scheduleStationJob(key,block.dimension,block.location,remaining/50);
  const progress=Math.floor(100*(1-remaining/Math.max(1,existing.endsAt-existing.startedAt)));
  const form=new ActionFormData().title("設備状態").body("§e加工中: "+existing.recipeId+"\n進捗: "+progress+"%\n残り: "+Math.ceil(remaining/1000)+"秒\n\n開始後に退出しても処理結果は保存されます。").button("閉じる");
  try{await form.show(player);}catch{}return;
 }
 const state=createFireState(readWorldState(posKey(block,"fire"),{}));
 const held=inv(player)?.getItem(player.selectedSlotIndex),fuel=(id==="anvil"||id==="drying_rack"||id==="composter"||id==="quern"||id==="smokehouse")?null:(held?FUELS[held.typeId]:null);
 if(fuel){if(!take(player,held.typeId,1)){player.sendMessage("§c燃料を取り出せません。");return;}const fuelStateSaved=writeWorldState(posKey(block,"fire"),addFuel(state,fuel));if(!fuelStateSaved){give(player,held.typeId,1);player.sendMessage("§c燃料状態を保存できなかったため、燃料を返却しました。");return;}if(id==="charcoal_forge")recordAchievement(player,"story.forge");player.sendMessage("§a燃料投入: "+Math.round(fuel.duration/20)+"秒分");return;}
 if(id==="crucible"){await crucibleStation(player,block,state);return;}
 const tempLabels={unheated:"未加熱",warming:"暖まり中",hot:"熱い",very_hot:"非常に熱い",faint_red:"かすかな赤熱",dark_red:"暗赤色",bright_red:"明るい赤熱",orange:"橙熱",yellow:"黄色熱",yellow_white:"黄白色",white:"白熱",brilliant_white:"強白熱"};
 const body=recipes.map((r,i)=>{const inputs=Object.entries(r.inputs).map(([itemId,amount])=>(count(player,itemId)>=amount?"§a":"§c")+(ITEM_LABELS[itemId]??itemId)+" ×"+amount+"§r").join("、");const outputs=Object.entries(r.outputs).map(([itemId,amount])=>(ITEM_LABELS[itemId]??itemId)+" ×"+amount).join("、");return(i+1)+". "+r.title+"\n   "+(id==="quern"?"手動回転 3回":id==="drying_rack"||id==="composter"?"所要時間 "+Math.ceil(r.durationTicks/20)+"秒":id==="smokehouse"?"焚き火の煙 / "+Math.ceil(r.durationTicks/20)+"秒":"必要温度 "+r.minimumTemperatureC+"°C / "+Math.ceil(r.durationTicks/20)+"秒")+"\n   材料: "+inputs+"\n   完成品: "+outputs;}).join("\n\n");
 const heldTemperature=Number(held?.getDynamicProperty(ITEM_TEMPERATURE_KEY)??0);const status=id==="smokehouse"?"\n\n隣接する焚き火を燃焼させ、80°C以上の煙を維持してください。":id==="quern"?"\n\n上臼石を材料と一緒に投入し、手動回転で穀物を挽きます。燃料・熱源は不要です。":id==="drying_rack"?"\n\n常温・時間式乾燥です。燃料は必要ありません。":id==="composter"?"\n\n常温で約10日間発酵させます。緑の素材と茶色の素材が必要です。":id==="anvil"?"\n\n手持ち金属温度: "+Math.floor(heldTemperature)+"°C（"+tempLabels[classifyTemperature(heldTemperature)]+"）\n鍛造温度に達した加熱インゴットが必要です。":"\n\n現在温度: "+Math.floor(state.temperatureC)+"°C（"+tempLabels[classifyTemperature(state.temperatureC)]+"）\n燃料残り: "+Math.ceil(state.burnTicks/20)+"秒";
 const form=new ActionFormData().title(id==="smokehouse"?"燻製設備":id==="anvil"?"金床":id==="drying_rack"?"乾燥棚":id==="composter"?"コンポスター":id==="quern"?"石臼":"加工設備").body(body+status);
 for(const recipe of recipes)form.button(recipe.title);
 if(id==="anvil")form.button("水で冷却");
 form.button("閉じる");
 let response;try{response=await form.show(player);}catch{player.sendMessage("§c設備UIを開けませんでした。");return;}
 if(response.canceled)return;
 if(id==="anvil"&&response.selection===recipes.length){
  const heldNow=inv(player)?.getItem(player.selectedSlotIndex);let water=false;
  for(let x=-2;x<=2&&!water;x++)for(let z=-2;z<=2&&!water;z++)for(const y of [0,1]){try{const b=block.dimension.getBlock({x:block.location.x+x,y:block.location.y+y,z:block.location.z+z});if(b&&(b.typeId==="minecraft:water"||b.typeId==="minecraft:flowing_water")){water=true;break;}}catch{}}
  if(!water){player.sendMessage("§c近くに水が必要です。");return;}
  const coolingMap={"tfc:heated_copper_ingot":"tfc:copper_ingot","tfc:heated_tin_ingot":"tfc:tin_ingot","tfc:heated_bronze_ingot":"tfc:bronze_ingot"};const output=coolingMap[heldNow?.typeId];if(!output||!take(player,heldNow.typeId,1)){player.sendMessage("§c加熱済みの銅・錫・青銅インゴットを手に持ってください。");return;}
  if(!give(player,output,1)){give(player,heldNow.typeId,1);player.sendMessage("§c冷却後のインゴットを渡せませんでした。加熱インゴットを返却しました。");return;}player.sendMessage("§b金属インゴットを水で冷却しました。");return;
 }
 if(response.selection>=recipes.length)return;
 const recipe=recipes[response.selection];
 if(id==="smokehouse"&&!hasActiveSmokeSource(block)){player.sendMessage("§c燻製設備の隣に、燃焼中で80°C以上の焚き火が必要です。");return;}
 if(id==="quern"){await processQuernManually(player,block,recipe);return;}
 if(id==="anvil"){const requiredId=Object.keys(recipe.inputs)[0],heldNow=inv(player)?.getItem(player.selectedSlotIndex),profile=HEATED_METAL_PROFILES[requiredId],temperature=Number(heldNow?.getDynamicProperty(ITEM_TEMPERATURE_KEY)??0);if(!profile||heldNow?.typeId!==requiredId||temperature<profile.forgingTemperatureC){player.sendMessage("§c手持ちの加熱インゴットが鍛造温度に達していません。必要温度: "+(profile?.forgingTemperatureC??0)+"°C");return;}}
 if(recipe.alloyId){const matches=findMatchingAlloys(recipe.metalInputs,{recipes:[{id:recipe.alloyId,components:recipe.alloyComponents}]});if(!matches.includes(recipe.alloyId)){player.sendMessage("§c合金の配合比が範囲外です。");return;}}
 if(!["anvil","drying_rack","composter","quern","smokehouse"].includes(id)&&!canProcessAtTemperature(state,recipe.minimumTemperatureC)){player.sendMessage("§c温度不足です。");return;}
 for(const [itemId,amount] of Object.entries(recipe.inputs)){if(count(player,itemId)<amount){player.sendMessage("§c材料不足: "+itemId+" ×"+amount);return;}}
 const foodFreshnessState=getStationInputFoodFreshness(player,recipe.inputs);if(foodFreshnessState?.spoiledInput){player.sendMessage("§c傷んだ食材は加工に使用できません。");return;}const foodFreshness=foodFreshnessState?.freshness;
 const consumedInputs={};
 for(const [itemId,amount] of Object.entries(recipe.inputs)){if(!take(player,itemId,amount)){for(const [rollbackId,rollbackAmount] of Object.entries(consumedInputs))give(player,rollbackId,rollbackAmount);player.sendMessage("§c材料の取り出しに失敗したため、投入済み材料を返却しました。");return;}consumedInputs[itemId]=amount;}
 const now=Date.now(),job={status:"running",recipeId:recipe.id,outputs:recipe.outputs,...(Number.isFinite(foodFreshness)?{foodFreshness}:{}),playerId:player.id,startedAt:now,endsAt:now+recipe.durationTicks*50,dimensionId:block.dimension.id,location:{x:block.location.x,y:block.location.y,z:block.location.z}};
 if(!writeWorldState(key,job)){for(const [rollbackId,rollbackAmount] of Object.entries(consumedInputs))give(player,rollbackId,rollbackAmount);player.sendMessage("§c加工状態を保存できなかったため、材料を返却しました。");return;}
 player.sendMessage("§e加工を開始しました。途中退出後もジョブを保存します。");
 scheduleStationJob(key,block.dimension,block.location,recipe.durationTicks);
}
async function knap(player){
 let progress=null;try{progress=JSON.parse(String(player.getDynamicProperty(PROGRESS_KEY)??"null"));}catch{progress=null;}
 if(Array.isArray(progress))progress={recipe:"stone_shard",selected:progress};
 if(!progress||!["stone_shard","clay_vessel"].includes(progress.recipe))progress=null;
 if(!progress){
  const choose=new ActionFormData().title("ナッピング").body("作るものを選んでください。\n\n粘土容器は4か所、石片は3か所を削ります。");
  choose.button("粘土容器（粘土玉×4）");choose.button("石片（火打石×1）");choose.button("閉じる");
  let choice;try{choice=await choose.show(player);}catch{return;}
  if(choice.canceled||choice.selection===undefined||choice.selection>=2)return;
  progress={recipe:choice.selection===0?"clay_vessel":"stone_shard",selected:[]};
 }
 const recipe=progress.recipe,target=recipe==="clay_vessel"?[0,4,20,24]:[0,12,24];
 let selected=[...new Set((Array.isArray(progress.selected)?progress.selected:[]).filter(v=>Number.isInteger(v)&&v>=0&&v<25))];
 const grid=Array.from({length:5},(_,row)=>Array.from({length:5},(_,col)=>{const n=row*5+col;return selected.includes(n)?"[●]":"[ ]";}).join(" ")).join("\n");
 const material=recipe==="clay_vessel"?"粘土容器":"石片";
 const form=new ActionFormData().title(material+"のナッピング").body("5×5の枠から不要なマスを選んでください。\n"+grid+"\n\n選択済み: "+selected.length+"/"+target.length+"\n同じ位置を再選択すると解除できます。");
 for(let i=0;i<25;i++)form.button((selected.includes(i)?"§a● ":"§7○ ")+"位置 "+(i+1));
 form.button("成形するものを変更");form.button("閉じる");
 let response;try{response=await form.show(player);}catch{return;}
 if(response.canceled||response.selection===undefined||response.selection===26)return;
 if(response.selection===25){player.setDynamicProperty(PROGRESS_KEY,"null");player.sendMessage("§e成形するものを選び直してください。");return;}
 const index=response.selection;
 if(selected.includes(index))selected=selected.filter(v=>v!==index);else if(selected.length<target.length)selected.push(index);
 player.setDynamicProperty(PROGRESS_KEY,JSON.stringify({recipe,selected}));
 if(selected.length<target.length){player.sendMessage("§e削る位置を記録しました。");return;}
 const correct=selected.length===target.length&&target.every(v=>selected.includes(v));
 player.setDynamicProperty(PROGRESS_KEY,"null");
 if(!correct){player.sendMessage("§c形が合いません。もう一度最初から成形してください。");return;}
 if(recipe==="clay_vessel"){
  if(count(player,"minecraft:clay_ball")<4){player.sendMessage("§c粘土玉が不足しています。必要数: 4");return;}
  if(!take(player,"minecraft:clay_ball",4)){player.sendMessage("§c粘土玉を取り出せませんでした。");return;}
  if(!give(player,"tfc:clay_vessel",1)){give(player,"minecraft:clay_ball",4);player.sendMessage("§c成形品を渡せませんでした。粘土玉を返却しました。");return;}recordAchievement(player,"story.knap_clay");player.sendMessage("§a未焼成の粘土容器を成形しました。Pit Kilnで焼成してください。");
 }else{
  if(take(player,"tfc:flint",1)){if(!give(player,"tfc:stone_shard",2)){give(player,"tfc:flint",1);player.sendMessage("§c石片を渡せませんでした。火打石を返却しました。");return;}player.sendMessage("§a石片を2個作成しました。");}
  else player.sendMessage("§c火打石がありません。");
 }
}
function soilKey(block){return posKey(block,"soil");}
function readSoil(block,savedInput){const raw=savedInput??readWorldState(soilKey(block),{});const saved=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw:{};const needsSubstrate=saved.soilType==null;const needsBiome=saved.fertilityClass==null||saved.rainfallMultiplier==null;let substrate,biomeId="minecraft:plains";if(needsSubstrate||needsBiome){try{if(needsSubstrate)substrate=block.below()?.typeId;if(needsBiome)biomeId=block.dimension.getBiome({x:Math.floor(block.location.x),y:Math.floor(block.location.y),z:Math.floor(block.location.z)}).id;}catch{}}return createSoilState({...saved,soilType:saved.soilType??inferSoilTypeFromBlockId(substrate),fertilityClass:saved.fertilityClass??inferSoilFertilityClassFromBiomeId(biomeId),rainfallMultiplier:saved.rainfallMultiplier??inferBiomeRainfallMultiplierFromBiomeId(biomeId)});}
function recoverPendingCropJournalAboveSoil(soilBlock){
 try{
  const crop=soilBlock.above();
  if(crop?.typeId!=="tfc:crop"||crop.permutation.getState("tfc:part")==="upper")return true;
  const key=posKey(crop,"crop_update_journal");
  const pendingResult=readCropTickJournal(key);
  if(!pendingResult.present)return true;
  if(!pendingResult.valid){console.warn("[TFC-Bedrook] invalid crop update journal preserved; soil update paused:",key);return false;}
  if(applyCropTickJournal(crop,pendingResult.journal))return true;
  console.warn("[TFC-Bedrook] soil update deferred until crop journal recovery:",key);
  return false;
 }catch(error){
  console.warn("[TFC-Bedrook] pending crop journal check deferred:",error);
  return false;
 }
}
function soilTick(block){
 if(!recoverPendingCropJournalAboveSoil(block))return;
 const rawSoilState=readWorldState(soilKey(block),{});
 const soil=readSoil(block,rawSoilState);
 const requestedTick=world.getDay()*24000+world.getTimeOfDay();
 const rawSoilClock=rawSoilState?.lastUpdateGameTick;
 const validSoilClock=rawSoilClock==null||(typeof rawSoilClock==="number"&&Number.isFinite(rawSoilClock)&&rawSoilClock>=0);
 if(!validSoilClock)soil.lastUpdateGameTick=null;
 const nowGameTick=soil.lastUpdateGameTick===null?requestedTick:Math.max(soil.lastUpdateGameTick,requestedTick);
 const elapsedHours=calculateElapsedSoilHours(soil.lastUpdateGameTick,nowGameTick);
 // Duplicate callbacks must not rescan adjacent chunks or rewrite state.
 if(soil.lastUpdateGameTick!==null&&elapsedHours<=0)return;
 // Observe water now; only the previously persisted observation may affect elapsed time.
 let observedNearbyWater=false;
 let waterScanComplete=true;
 for(const offset of SOIL_WATER_SCAN_OFFSETS){
  if(observedNearbyWater)break;
  try{
   const b=block.dimension.getBlock({x:block.location.x+offset.x,y:block.location.y,z:block.location.z+offset.z});
   if(!b){waterScanComplete=false;continue;}
   if(b.typeId==="minecraft:water"||b.typeId==="minecraft:flowing_water")observedNearbyWater=true;
  }catch{waterScanComplete=false;}
 }
 const nextObservedWater=waterScanComplete?observedNearbyWater:null;
 // The first tick establishes both the soil clock and its first water observation.
 if(soil.lastUpdateGameTick===null){
  soil.lastUpdateGameTick=nowGameTick;
  soil.nearbyWater=nextObservedWater;
  soil.nearbyWaterObservedGameTick=nowGameTick;
  if(!writeWorldState(soilKey(block),soil))console.warn("[TFC-Bedrook] soil clock initialization deferred:",soilKey(block));
  return;
 }
 const priorWaterObservationIsCurrent=soil.nearbyWaterObservedGameTick===soil.lastUpdateGameTick;
 const priorNearbyWater=priorWaterObservationIsCurrent&&soil.nearbyWater===true;
 const soilDimensionId=normalizeDimensionId(block.dimension.id);
 const rainfallResult=WEATHER_DIMENSIONS.includes(soilDimensionId)?integrateTfcWeatherRainfall(WEATHER_HISTORY_LEDGER,soilDimensionId,soil.lastUpdateGameTick,nowGameTick,{rainVariance:soil.rainfallVariance,isNorthernHemisphere:isTfcNorthernHemisphere(block.location.z),regionalMultiplier:soil.rainfallMultiplier}):{rainfallMm:0,coveredTicks:0,uncoveredTicks:nowGameTick-soil.lastUpdateGameTick};
 const rainfallMm=rainfallResult.rainfallMm;
 const next=advanceSoilHydration(soil,elapsedHours,{rainfallMm,evaporationPerHour:priorNearbyWater?0.02:0.15,shadeFactor:0.7});
 if(priorNearbyWater)next.hydration=Math.min(100,next.hydration+0.5*elapsedHours);
 next.lastUpdateGameTick=nowGameTick;
 next.nearbyWater=nextObservedWater;
 next.nearbyWaterObservedGameTick=nowGameTick;
 if(!writeWorldState(soilKey(block),next))console.warn("[TFC-Bedrook] soil update deferred; clock retained:",soilKey(block));
}

function isFreshWaterBlock(block){
 if(!block||(block.typeId!=="minecraft:water"&&block.typeId!=="minecraft:flowing_water"))return false;
 try{
  const biomeId=String(block.dimension.getBiome(block.location).id);
  return !/(?:^|:)(?:deep_)?(?:cold_|lukewarm_|warm_|frozen_)?ocean$/.test(biomeId);
 }catch{return false;}
}
function isFreshWaterloggedCrop(block){
 if(!block||block.typeId!=="tfc:crop")return false;
 try{
  if(block.isWaterlogged!==true)return false;
  const biomeId=String(block.dimension.getBiome(block.location).id);
  return !/(?:^|:)(?:deep_)?(?:cold_|lukewarm_|warm_|frozen_)?ocean$/.test(biomeId);
 }catch{return false;}
}
function evaluateCropNearbyRequirements(block,requiresWater,requiresSupport){
 if(!requiresWater&&!requiresSupport)return {hasWater:true,hasSupport:true};
 const l=block.location;
 let hasWater=!requiresWater,hasSupport=!requiresSupport;
 for(const offset of CROP_WATER_SCAN_OFFSETS){
  const isSupportOffset=offset.y>=0&&(offset.y<=1)&&((Math.abs(offset.x)===1&&offset.z===0)||(Math.abs(offset.z)===1&&offset.x===0));
  if((!hasWater&&!requiresWater)||(!hasSupport&&!isSupportOffset))continue;
  try{
   const nearby=block.dimension.getBlock({x:l.x+offset.x,y:l.y+offset.y,z:l.z+offset.z});
   if(!nearby)continue;
   if(!hasWater&&(nearby.typeId==="minecraft:water"||nearby.typeId==="minecraft:flowing_water"))hasWater=true;
   if(!hasSupport&&isSupportOffset&&nearby.typeId==="tfc:trellis")hasSupport=true;
  }catch{}
  if(hasWater&&hasSupport)break;
 }
 return {hasWater,hasSupport};
}
async function farmlandInteract(player,block){if(!player||!block)return;if(!recoverPendingCropJournalAboveSoil(block)){player.sendMessage("§e作物データの復旧中です。少し待ってからもう一度操作してください。");return;}const held=inv(player)?.getItem(player.selectedSlotIndex);const soil=readSoil(block);
const seedProfile=Object.values(CROP_PROFILES).find(profile=>profile.seed===held?.typeId);
if(seedProfile){const cropType=Object.keys(CROP_PROFILES).find(key=>CROP_PROFILES[key]===seedProfile);const isRice=cropType==="rice";const top=block.above();const plantingWaterBlockId=isRice?top?.typeId:null;const hasRiceWater=isRice&&isFreshWaterBlock(top)&&top.above()?.isAir===true;const availableSpace=isRice?(hasRiceWater?1:0):top?.isAir?(seedProfile.twoBlock?(top.above()?.isAir?2:1):1):0;const nearby=evaluateCropNearbyRequirements(block,seedProfile.requiresWater,seedProfile.supportRequired);const season=getCropSeasonFromMonthIndex(getTfcCalendarDate(world.getDay()).monthIndex);const seasonEvaluation=evaluateCropSeason(seedProfile,season);if(!seasonEvaluation.canPlant){player.sendMessage("§cこの作物は現在の季節には植え付けできません。");return;}const planting=evaluateCropPlantingConditions(seedProfile,{availableSpace,hasFreshWater:isRice?hasRiceWater:nearby.hasWater,hasSupport:nearby.hasSupport});if(!planting.suitable){const reason=planting.failures[0];player.sendMessage(reason==="insufficient_space"?(seedProfile.twoBlock?"§cこの作物には2ブロック分の空間が必要です。":"§c耕作土の上に空間が必要です。"):reason==="fresh_water_required"?"§cこの作物には近くの淡水が必要です。":"§cこの作物には隣接する支柱（TFCトレリス）が必要です。");return;}if(take(player,seedProfile.seed,1)){
 let cropPlaced=false;
 try{
  top.setType("tfc:crop");cropPlaced=true;
  top.setPermutation(top.permutation.withState("tfc:crop_type",cropType).withState("tfc:part","lower").withState("tfc:condition","healthy"));
  if(isRice)top.setWaterlogged(true);
  const initialCropState=[
   ["crop_progress",0],["crop_quality",1],["crop_yield_weight",0],
   ["crop_absorbed_nutrients",{nitrogen:0,phosphorus:0,potassium:0}],
   ["crop_expiry",0],["crop_expired",false],
   ["crop_last_update",world.getDay()*24000+world.getTimeOfDay()],
   ["crop_update_journal",null]
  ];
  for(const [key,value] of initialCropState)if(!writeWorldState(posKey(top,key),value))throw new Error("crop state persistence failed: "+key);
 }catch(error){
  let blockRolledBack=!cropPlaced;
  if(cropPlaced){try{top.setType(isRice?plantingWaterBlockId:"minecraft:air");blockRolledBack=isRice?top.typeId===plantingWaterBlockId:top.isAir;}catch{blockRolledBack=false;}}
  if(blockRolledBack){
   for(const kind of ["crop_progress","crop_quality","crop_yield_weight","crop_absorbed_nutrients","crop_expiry","crop_expired","crop_last_update","crop_update_journal","crop_spread_parent","crop_spread_used"]){
    try{world.setDynamicProperty(posKey(top,kind),undefined);}catch(cleanupError){console.warn("[TFC-Bedrook] failed planting metadata cleanup deferred:",posKey(top,kind),cleanupError);}
   }
   const refunded=give(player,seedProfile.seed,1);
   player.sendMessage(refunded?"§c作物の初期化に失敗したため、種を返却しました。":"§c作物の初期化と種の返却に失敗しました。管理者に報告してください。");
  }else{
   player.sendMessage("§e作物の初期化が途中で停止しました。ブロックは残して種の二重返却を防ぎました。");
  }
  console.warn("[TFC-Bedrook] crop planting transaction deferred:",error);
  return;
 }
 player.sendMessage("§a"+(({"tfc:grain":"小麦","tfc:maize":"トウモロコシ","tfc:potato":"ジャガイモ","tfc:barley":"大麦","tfc:oat":"オーツ麦","tfc:rye":"ライ麦","tfc:beet":"ビーツ","tfc:cabbage":"キャベツ","tfc:carrot":"ニンジン","tfc:garlic":"ニンニク","tfc:onion":"タマネギ","tfc:squash":"カボチャ","tfc:lentils":"レンズ豆","tfc:soybean":"大豆","tfc:peanuts":"落花生","tfc:rice":"米","tfc:cassava":"キャッサバ","tfc:green_beans":"インゲン","tfc:pumpkin":"カボチャ","tfc:melon":"メロン","tfc:tomato":"トマト","tfc:red_bell_pepper":"赤パプリカ","tfc:yellow_bell_pepper":"黄パプリカ","tfc:alfalfa":"アルファルファ","tfc:canola":"カノーラ","tfc:radish":"ラディッシュ","tfc:sugarcane":"サトウキビ","tfc:jute":"ジュート","tfc:papyrus":"パピルス"}[cropType]??"作物"))+"を植えました。");
 }return;}
const fertilizer=FERTILIZER_PROFILES[held?.typeId];if(fertilizer){if(take(player,held.typeId,1)){const nextSoil=applyFertilizer(soil,fertilizer.nutrients);if(!writeWorldState(soilKey(block),nextSoil)){const refunded=give(player,held.typeId,1);player.sendMessage(refunded?"§c土壌保存に失敗したため肥料を返却しました。":"§c土壌保存と肥料返却に失敗しました。管理者に報告してください。");return;}if(["nitrogen","phosphorus","potassium"].every(nutrient=>Number(nextSoil[nutrient]??0)>=100))recordAchievement(player,"world.full_fertilizer");player.sendMessage("§a"+fertilizer.name+"を混ぜました。"+Object.entries(fertilizer.nutrients).map(([name,value])=>name+" +"+value).join(" / ")+"（土壌肥沃度補正後）");}return;}
const soilNames={loam:"壌土",silt:"シルト",clay:"粘土質"};const fertilityNames={entisol:"エンティソル",andisol:"アンドソル",fluvisol:"フルビソル",alfisol:"アルフィソル",mollisol:"モリソル",podzol:"ポドゾル",aridisol:"アリディソル",oxisol:"オキシソル"};const form=new ActionFormData().title("土壌状態").body("基質: "+(soilNames[soil.soilType]??soil.soilType)+"\n土壌肥沃度: "+(fertilityNames[soil.fertilityClass]??soil.fertilityClass)+"（肥料効果 ×"+({entisol:1,andisol:1.1,fluvisol:1.1,alfisol:1.1,mollisol:1.2,podzol:0.9,aridisol:0.9,oxisol:0.8}[soil.fertilityClass]??1).toFixed(1)+"）\n推定気温: "+temperatureAt(block.dimension,block.location).toFixed(1)+"°C\n年間降水量: "+(soil.annualRainfallMm==null?"未設定":Math.round(soil.annualRainfallMm)+" mm / TFC年")+"\n雨量季節変動: "+(soil.annualRainfallMm==null?"地域気候未接続":Math.round(soil.rainfallVariance*100)+"%")+"\n水分: "+Math.floor(soil.hydration)+"%\n窒素: "+Math.floor(soil.nitrogen)+"\nリン: "+Math.floor(soil.phosphorus)+"\nカリウム: "+Math.floor(soil.potassium)+"\n\n骨粉・堆肥・木灰・硝石粉末・シルバイト粉末を持って操作すると、土壌肥沃度に応じた肥料効果が得られます。").button("閉じる");try{await form.show(player);}catch{}
}
function currentTemperatureC(y=63,biomeId="minecraft:plains",z=0){const profile=getBiomeClimateProfile(biomeId);const day=((world.getDay()%96)+96)%96;const randoms=sampleTfcDailyTemperatureRandoms(day,Math.floor(z));return calculateTfcTemperatureAtPosition({averageSeaLevelTemperatureC:profile.meanAnnualTempC,y:Math.floor(y),z:Math.floor(z),dayOfYear:day,fractionOfDay:world.getTimeOfDay()/24000,...randoms});}
function temperatureAt(dimension,location){let biomeId="minecraft:plains";try{biomeId=dimension.getBiome({x:Math.floor(location.x),y:Math.floor(location.y),z:Math.floor(location.z)}).id;}catch{}return currentTemperatureC(location.y,biomeId,location.z);}
function trySpreadFruit(block,profile){
 const fruitBlock=profile.fruitBlock;if(!fruitBlock)return;
 // Avoid neighbor and climate reads on the 80% of ticks when spreading does not occur.
 if(Math.random()>=0.2)return;
 const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
 let existing=0;const candidates=[];
 const soilIds=["tfc:farmland","minecraft:farmland","minecraft:dirt","minecraft:grass_block","minecraft:coarse_dirt"];
 for(const [dx,dz] of dirs){
  const location={x:block.location.x+dx,y:block.location.y,z:block.location.z+dz};
  // A crop may sit at a chunk edge. An unloaded/invalid neighbor must be
  // ignored, not allowed to abort the crop tick or partially spread a cluster.
  try{
   const target=block.dimension.getBlock(location);
   if(target?.typeId===fruitBlock){existing++;continue;}
   if(target?.isAir!==true)continue;
   const below=target.below();
   if(!below||!soilIds.includes(below.typeId))continue;
   // Spreading crops may only colonize a tile whose own soil and current climate
   // satisfy the same crop profile as the parent plant.
   const candidateSoil=readSoil(below);
   const candidateClimate={temperatureC:temperatureAt(block.dimension,location)};
   if(evaluateCropGrowth(profile,candidateClimate,candidateSoil).suitable)candidates.push({target,location});
  }catch(error){
   // Chunk-boundary reads can fail while a neighboring chunk is unavailable.
   // The next scheduled crop tick safely retries; no world state was changed.
   continue;
  }
 }
 if(existing>=2||candidates.length===0)return;
 const selected=candidates[Math.floor(Math.random()*candidates.length)];
 try{selected.target.setType(fruitBlock);}
 catch(error){console.warn("[TFC-Bedrook] crop fruit spread deferred at chunk boundary:",selected.location,error);}
}
function removeTwoBlockCropUpperForHarvest(block,cropType){
 let upper,upperAge;
 try{
  upper=block.above();
  if(!upper||upper.typeId!=="tfc:crop"||upper.permutation.getState("tfc:part")!=="upper"||upper.permutation.getState("tfc:crop_type")!==cropType)return null;
  upperAge=Number(upper.permutation.getState("tfc:age")??2);
  upper.setType("minecraft:air");
  if(!upper.isAir)throw new Error("upper crop half remained after removal");
 }catch(error){
  if(upper)try{upper.setType("tfc:crop");upper.setPermutation(upper.permutation.withState("tfc:crop_type",cropType).withState("tfc:part","upper").withState("tfc:age",upperAge??2));}catch(restoreError){console.warn("[TFC-Bedrook] crop upper-half removal rollback failed:",restoreError);}
  console.warn("[TFC-Bedrook] crop upper-half removal failed:",error);
  return null;
 }
 return ()=>{
  try{
   upper.setType("tfc:crop");
   upper.setPermutation(upper.permutation.withState("tfc:crop_type",cropType).withState("tfc:part","upper").withState("tfc:age",upperAge));
   return true;
  }catch(error){console.warn("[TFC-Bedrook] crop upper-half restoration failed:",error);return false;}
 };
}

function prepareCropHarvestReset(block,nextAge){
 const keys=["crop_progress","crop_quality","crop_yield_weight","crop_absorbed_nutrients","crop_expiry","crop_expired","crop_last_update","crop_update_journal","crop_spread_parent","crop_spread_used"];
 const before=new Map();
 for(const kind of keys){
  const key=posKey(block,kind);
  try{before.set(kind,world.getDynamicProperty(key));}
  catch(error){console.warn("[TFC-Bedrook] crop harvest metadata snapshot failed; harvest aborted:",key,error);return null;}
 }
 const previousAge=Number(block.permutation.getState("tfc:age")??0);
 const reset=[
  ["crop_progress",0],["crop_quality",1],["crop_yield_weight",0],
  ["crop_absorbed_nutrients",{nitrogen:0,phosphorus:0,potassium:0}],
  ["crop_expiry",0],["crop_expired",false],
  ["crop_last_update",world.getDay()*24000+world.getTimeOfDay()],
  ["crop_update_journal",null],["crop_spread_parent",null],["crop_spread_used",null]
 ];
 const restore=()=>{
  let ok=true;
  for(const [kind,raw] of before){try{world.setDynamicProperty(posKey(block,kind),raw);}catch{ok=false;}}
  try{block.setPermutation(block.permutation.withState("tfc:age",previousAge));}catch{ok=false;}
  return ok;
 };
 for(const [kind,value] of reset)if(!(kind==="crop_spread_parent"||kind==="crop_spread_used"?writeWorldStateIfChanged(posKey(block,kind),null):writeWorldState(posKey(block,kind),value))){if(!restore())console.warn("[TFC-Bedrook] crop harvest reset rollback incomplete:",posKey(block,"crop_update_journal"));return null;}
 try{block.setPermutation(block.permutation.withState("tfc:age",nextAge));}
 catch(error){if(!restore())console.warn("[TFC-Bedrook] crop harvest reset rollback incomplete:",posKey(block,"crop_update_journal"));console.warn("[TFC-Bedrook] crop harvest reset failed:",error);return null;}
 return restore;
}

async function cropInteractUnlocked(player,clicked){
 if(!player||!clicked||clicked.typeId!=="tfc:crop")return;
 const block=clicked.permutation.getState("tfc:part")==="upper"?clicked.below():clicked;
 if(!block||block.typeId!=="tfc:crop"||block.permutation.getState("tfc:part")==="upper")return;
 let soilBlock;try{soilBlock=block.below();if(!soilBlock||!recoverPendingCropJournalAboveSoil(soilBlock)){player.sendMessage("§e作物データの復旧中です。少し待ってから再試行してください。");return;}}catch{player.sendMessage("§e作物データを確認できません。少し待ってから再試行してください。");return;}
 const cropType=block.permutation.getState("tfc:crop_type")??"wheat";
 const profile=CROP_PROFILES[cropType]??CROP_PROFILES.wheat;
 const age=Number(block.permutation.getState("tfc:age")??0);
 if(readWorldState(posKey(block,"crop_expired"),false)===true){player.sendMessage("§cこの作物は枯死しています。ブロックを破壊して片付けてください。");return;}
 const progress=Math.max(0,Math.min(100,Number(readWorldState(posKey(block,"crop_progress"),0))||0));
 const quality=Math.max(0,Math.min(1,Number(readWorldState(posKey(block,"crop_quality"),1))||0));
 const absorbed=readWorldState(posKey(block,"crop_absorbed_nutrients"),{nitrogen:0,phosphorus:0,potassium:0});
 const soil=readSoil(soilBlock);
 const held=inv(player)?.getItem(player.selectedSlotIndex);
 if(held?.typeId==="tfc:rotten_compost"){
  if(!take(player,"tfc:rotten_compost",1))return;
  if(!writeWorldState(posKey(block,"crop_expired"),true)){
   const refunded=give(player,"tfc:rotten_compost",1);
   player.sendMessage(refunded?"§c作物状態の保存に失敗したため腐敗堆肥を返却しました。":"§c作物状態の保存と腐敗堆肥の返却に失敗しました。管理者に報告してください。");
   return;
  }
  syncCropConditionState(block,"dead");
  recordAchievement(player,"world.rotten_compost");
  player.sendMessage("§c腐敗堆肥の影響で作物が枯死しました。");
  return;
 }
 const fertilizer=FERTILIZER_PROFILES[held?.typeId];
 if(fertilizer){
  if(!take(player,held.typeId,1))return;
  const nextSoil=applyFertilizer(soil,fertilizer.nutrients);
  if(!writeWorldState(soilKey(soilBlock),nextSoil)){
   const refunded=give(player,held.typeId,1);
   player.sendMessage(refunded?"§c土壌保存に失敗したため肥料を返却しました。":"§c土壌保存と肥料返却に失敗しました。管理者に報告してください。");
   return;
  }
  if(["nitrogen","phosphorus","potassium"].every(nutrient=>Number(nextSoil[nutrient]??0)>=100))recordAchievement(player,"world.full_fertilizer");
  player.sendMessage("§a"+fertilizer.name+"を作物に与えました。"+Object.entries(fertilizer.nutrients).map(([name,value])=>name+" +"+value).join(" / ")+"（土壌肥沃度補正後）");
  return;
 }
 const temperature=temperatureAt(block.dimension,block.location);
 const calendar=getTfcCalendarDate(((world.getDay()%96)+96)%96);
 const evaluation=evaluateCropGrowth(profile,{temperatureC:temperature},soil);
 const season=getCropSeasonFromMonthIndex(calendar.monthIndex);
 const seasonEvaluation=evaluateCropSeason(profile,season);
 const stageNames=["発芽前","成長初期","成長中","成熟"];
 const name=({wheat:"小麦",maize:"トウモロコシ",potato:"ジャガイモ",barley:"大麦",oat:"オーツ麦",rye:"ライ麦",beet:"ビーツ",cabbage:"キャベツ",carrot:"ニンジン",garlic:"ニンニク",onion:"タマネギ",squash:"カボチャ",lentils:"レンズ豆",soybean:"大豆",peanuts:"落花生",rice:"米",cassava:"キャッサバ",green_beans:"インゲン",pumpkin:"カボチャ",melon:"メロン",tomato:"トマト",red_bell_pepper:"赤パプリカ",yellow_bell_pepper:"黄パプリカ",alfalfa:"アルファルファ",canola:"カノーラ",radish:"ラディッシュ",sugarcane:"サトウキビ",jute:"ジュート",papyrus:"パピルス"})[cropType]??cropType;
 const requirements=[];
 let cropStatusLightLevel=null;try{cropStatusLightLevel=block.getLightLevel();}catch{}
 requirements.push("光量: 12以上");
 requirements.push("季節: "+season+"（"+(seasonEvaluation.canGrow?"成長可能":"成長休止")+" / "+(seasonEvaluation.canHarvest?"収穫可能":"収穫不可")+"）");
 requirements.push("気温: "+profile.minTemperatureC+"〜"+profile.maxTemperatureC+"°C");
 requirements.push("土壌水分: "+profile.minHydration+"〜"+profile.maxHydration+"%");
 if(profile.requiresWater)requirements.push("近くに淡水が必要");
 if(profile.supportRequired)requirements.push("隣接するトレリスが必要");
 if(profile.twoBlock)requirements.push("高さ2ブロック必要");
 const failures=[];
 if(!canCropGrowAtLightLevel(cropStatusLightLevel))failures.push("光量が不足しています（12以上必要）");
 if(!seasonEvaluation.canGrow)failures.push("現在の季節は成長休止期間です");
 if(!seasonEvaluation.canHarvest&&age>=3)failures.push("現在の季節は収穫期間外です");
 if(temperature<profile.minTemperatureC||temperature>profile.maxTemperatureC)failures.push("気温が適正範囲外");
 if(soil.hydration<profile.minHydration||soil.hydration>profile.maxHydration)failures.push("土壌水分が適正範囲外");
 const nearby=evaluateCropNearbyRequirements(block.below(),profile.requiresWater,profile.supportRequired);
 if(profile.requiresWater&&!nearby.hasWater)failures.push("近くに淡水がない");
 if(profile.supportRequired&&!nearby.hasSupport)failures.push("トレリスがない");
 const canHarvest=canHarvestCrop(profile,age)&&seasonEvaluation.canHarvest;
 const estimatedHarvestYield=canHarvest?(profile.pickable?calculatePickableCropYield(quality,0.5):calculateStandardCropYield(quality,0.5)):0;
 const harvestSeedNote=profile.pickable?"種の追加回収なし（株を残して摘み取り）":"種を1個回収";
 const body=[
  "段階: "+(stageNames[Math.max(0,Math.min(3,age))]??"不明"),
  "分類: "+({cereal:"穀物",legume:"豆類",vegetable:"野菜",spreading_vegetable:"広がる野菜",pickable_vegetable:"摘み取り野菜",cover:"被覆作物",misc:"その他"})[profile.category],
  "次の成長まで: "+Math.floor(progress)+"%",
  "収穫品質: "+Math.floor(quality*100)+"%",
  "収穫見込み: "+(canHarvest?estimatedHarvestYield+"個":"未成熟"),
  "収穫後: "+(canHarvest?harvestSeedNote:"成熟後に表示"),
  "",
  "暦: "+calendar.monthName+" "+calendar.dayOfMonth+"日・"+calendar.season,
  "",
  "環境",
  "現在気温: "+temperature.toFixed(1)+"°C",
  "土壌水分: "+Math.floor(soil.hydration)+"%",
  "窒素 N: "+Math.floor(soil.nitrogen)+" / リン P: "+Math.floor(soil.phosphorus)+" / カリウム K: "+Math.floor(soil.potassium),
  "現在の土壌養分比: "+Math.floor(evaluation.nutrientFactor*100)+"%",
  "この株の累積吸収量 N/P/K: "+Math.floor(absorbed.nitrogen??0)+" / "+Math.floor(absorbed.phosphorus??0)+" / "+Math.floor(absorbed.potassium??0),
  "",
  "栽培条件",
  ...requirements,
  "",
  failures.length?"成長を妨げている条件: "+failures.join("、"):"気温・水分の基本条件は適合しています。"
 ].join("\n");
 const form=new ActionFormData().title(name+"の状態").body(body);
 if(canHarvest)form.button("収穫する");
 form.button("閉じる");
 let response;try{response=await form.show(player);}catch{return;}
 if(response.canceled||response.selection===undefined||!canHarvest||response.selection!==0)return;
 if(block.typeId!=="tfc:crop"||block.permutation.getState("tfc:part")==="upper"||(block.permutation.getState("tfc:crop_type")??"wheat")!==cropType){player.sendMessage("§e収穫前に作物が置き換わりました。");return;}
 try{soilBlock=block.below();if(!soilBlock||!recoverPendingCropJournalAboveSoil(soilBlock)){player.sendMessage("§e作物データの復旧中です。収穫を中止しました。");return;}}catch{player.sendMessage("§e作物データを確認できないため、収穫を中止しました。");return;}
 if(readWorldState(posKey(block,"crop_expired"),false)===true){player.sendMessage("§e収穫前に作物が枯死しました。");return;}
 const currentAge=Number(block.permutation.getState("tfc:age")??0);
 const currentCalendar=getTfcCalendarDate(((world.getDay()%96)+96)%96);
 const currentSeason=getCropSeasonFromMonthIndex(currentCalendar.monthIndex);
 const currentSeasonEvaluation=evaluateCropSeason(profile,currentSeason);
 if(!canHarvestCrop(profile,currentAge)||!currentSeasonEvaluation.canHarvest){player.sendMessage("§e収穫前に作物の状態または季節が変化しました。");return;}
 const currentQuality=Math.max(0,Math.min(1,Number(readWorldState(posKey(block,"crop_quality"),1))||0));
 if(profile.pickable){
  const yieldCount=calculatePickableCropYield(currentQuality);
  const harvestItem=currentAge>=3?"tfc:"+cropType:profile.harvest;
  const rollback=prepareCropHarvestReset(block,1);
  if(!rollback){player.sendMessage("§c収穫状態を保存できなかったため、収穫を中止しました。");return;}
  const delivery= giveCropOutputs(player,[[harvestItem,yieldCount]]);
  if(delivery!==true){
   if(delivery===false){const restored=rollback();player.sendMessage(restored?"§c所持品に空きがないため収穫できません。":"§c収穫物を渡せず、作物データの復旧にも失敗しました。作物には触れず管理者に報告してください。");if(!restored)console.warn("[TFC-Bedrook] crop harvest rollback incomplete:",posKey(block,"crop_update_journal"));}
   else player.sendMessage("§c収穫物の一部配送後に復旧できませんでした。重複防止のため株は収穫済み状態を維持します。");
   return;
  }
  
  player.sendMessage("§a実を収穫しました。株は残り、再び成長します。");
  return;
 }
 if(profile.spreading)return;
 const yieldCount=calculateStandardCropYield(currentQuality);
 const rollback=prepareCropHarvestReset(block,0);
 if(!rollback){player.sendMessage("§c収穫状態を保存できなかったため、収穫を中止しました。");return;}
 const restoreUpper=profile.twoBlock?removeTwoBlockCropUpperForHarvest(block,cropType):()=>true;
 if(!restoreUpper){const restored=rollback();player.sendMessage(restored?"§c上半分を確認できなかったため収穫を中止しました。":"§c作物の復旧に失敗しました。作物には触れず管理者に報告してください。");return;}
 const delivery=giveCropOutputs(player,[[profile.harvest,yieldCount],[profile.seed,1]]);
 if(delivery!==true){
  if(delivery===false){const upperRestored=restoreUpper();const cropRestored=rollback();const restored=upperRestored&&cropRestored;player.sendMessage(restored?"§c所持品に空きがないため収穫できません。":"§c収穫に失敗し、作物の復旧にも失敗しました。作物には触れず管理者に報告してください。");if(!restored)console.warn("[TFC-Bedrook] crop harvest rollback incomplete:",posKey(block,"crop_update_journal"));}
  else player.sendMessage("§c収穫物の一部配送後に復旧できませんでした。重複防止のため株は収穫済み状態を維持します。");
  return;
 }
 
 player.sendMessage("§a収穫しました。収穫量補正: "+Math.floor(currentQuality*100)+"% / "+yieldCount+"個");
}


async function cropInteract(player,clicked){
 if(!player||!clicked||clicked.typeId!=="tfc:crop")return;
 let block;try{block=clicked.permutation.getState("tfc:part")==="upper"?clicked.below():clicked;}catch{return;}
 if(!block)return;
 const key=posKey(block,"crop_harvest_lock");
 if(cropInteractionLocks.has(key)){player.sendMessage("§eこの作物は別のプレイヤーが操作中です。");return;}
 const token={playerId:player.id??"unknown"};
 cropInteractionLocks.set(key,token);
 try{return await cropInteractUnlocked(player,clicked);}
 finally{if(cropInteractionLocks.get(key)===token)cropInteractionLocks.delete(key);}
}

function applyCropTickJournal(block,journal){
 if(!journal||journal.version!==1||!journal.soil||typeof journal.soil!=="object"||!journal.absorbed||typeof journal.absorbed!=="object")return false;
 try{
  if(block?.typeId!=="tfc:crop"||block.permutation.getState("tfc:part")==="upper"||(block.permutation.getState("tfc:crop_type")??"wheat")!==journal.cropType)return false;
 }catch{return false;}
 const finite=(value)=>typeof value==="number"&&Number.isFinite(value);
 if(!["hydration","nitrogen","phosphorus","potassium"].every(key=>finite(journal.soil[key])&&journal.soil[key]>=0&&journal.soil[key]<=100))return false;
 if(!["nitrogen","phosphorus","potassium"].every(key=>finite(journal.absorbed[key])&&journal.absorbed[key]>=0))return false;
 if(!finite(journal.expiry)||journal.expiry<0||typeof journal.expired!=="boolean"||!finite(journal.quality)||journal.quality<0||journal.quality>1||!finite(journal.weight)||journal.weight<0||!finite(journal.progress)||journal.progress<0||journal.progress>=100||!finite(journal.lastUpdate)||journal.lastUpdate<0||!Number.isInteger(journal.age)||journal.age<0||journal.age>3||typeof journal.cropType!=="string"||!CROP_PROFILES[journal.cropType]||typeof journal.createUpper!=="boolean"||(journal.createUpper&&(!CROP_PROFILES[journal.cropType].twoBlock||journal.age<2)))return false;
 let soilBlock,upperBlock=null;
 try{
  soilBlock=block.below();
  if(!soilBlock)return false;
  if(journal.createUpper||(CROP_PROFILES[journal.cropType].twoBlock&&journal.age>=2)){
   upperBlock=block.above();
   if(!upperBlock)return false;
   if(!upperBlock.isAir){
    if(upperBlock.typeId!=="tfc:crop"||upperBlock.permutation.getState("tfc:part")!=="upper"||upperBlock.permutation.getState("tfc:crop_type")!==journal.cropType)return false;
   }
  }
 }catch{return false;}
 const key=posKey(block,"crop_update_journal");
 const writes=[
  [soilKey(soilBlock),journal.soil],
  [posKey(block,"crop_absorbed_nutrients"),journal.absorbed],
  [posKey(block,"crop_expiry"),journal.expiry],
  [posKey(block,"crop_expired"),journal.expired],
  [posKey(block,"crop_quality"),journal.quality],
  [posKey(block,"crop_yield_weight"),journal.weight],
  [posKey(block,"crop_progress"),journal.progress],
  [posKey(block,"crop_last_update"),journal.lastUpdate]
 ];
 for(const [stateKey,value] of writes)if(!writeWorldStateIfChanged(stateKey,value))return false;
 try{
  const currentAge=Number(block.permutation.getState("tfc:age")??0);
  const condition=journal.expired?"dead":"healthy";
  const lowerPermutation=block.permutation.withState("tfc:condition",condition);
  if(currentAge!==journal.age||block.permutation.getState("tfc:condition")!==condition)block.setPermutation(lowerPermutation.withState("tfc:age",journal.age));
  if(upperBlock&&CROP_PROFILES[journal.cropType].twoBlock&&journal.age>=2){
   if(upperBlock.isAir)upperBlock.setType("tfc:crop");
   upperBlock.setPermutation(upperBlock.permutation.withState("tfc:crop_type",journal.cropType).withState("tfc:part","upper").withState("tfc:condition",condition).withState("tfc:age",journal.age));
  }
 }catch(error){console.warn("[TFC-Bedrook] crop block-state commit deferred:",error);return false;}
 if(!writeWorldState(key,null))return false;
 return true;
}
let agricultureTickSampleCounter=0;
function runSampledAgricultureTick(name,callback){
 agricultureTickSampleCounter++;
 if(agricultureTickSampleCounter%64!==0){callback();return;}
 const startedAt=Date.now();let failed=false;
 try{callback();}catch(error){failed=true;throw error;}finally{recordRuntimeTask(name+"-sample-1-of-64",startedAt,failed);}
}
function readCropNumber(block,field,fallback,min,max){const value=readWorldState(posKey(block,field),fallback);return typeof value==="number"&&Number.isFinite(value)?Math.min(max,Math.max(min,value)):fallback;}
function syncCropConditionState(block,condition){
 if(!block||block.typeId!=="tfc:crop"||!["healthy","dead"].includes(condition))return false;
 try{
  const part=block.permutation.getState("tfc:part");
  const cropType=block.permutation.getState("tfc:crop_type");
  const lower=part==="upper"?block.below():block;
  if(!lower||lower.typeId!=="tfc:crop"||lower.permutation.getState("tfc:part")==="upper")return false;
  const lowerType=lower.permutation.getState("tfc:crop_type");
  if(lowerType!==cropType)return false;
  if(lower.permutation.getState("tfc:condition")!==condition)lower.setPermutation(lower.permutation.withState("tfc:condition",condition));
  const profile=CROP_PROFILES[lowerType];
  if(profile?.twoBlock){
   const upper=lower.above();
   if(upper?.typeId==="tfc:crop"&&upper.permutation.getState("tfc:part")==="upper"&&upper.permutation.getState("tfc:crop_type")===lowerType&&upper.permutation.getState("tfc:condition")!==condition){
    upper.setPermutation(upper.permutation.withState("tfc:condition",condition));
   }
  }
  return true;
 }catch(error){console.warn("[TFC-Bedrook] crop condition state sync deferred:",error);return false;}
}
function cropTick(block){
 if(block.permutation.getState("tfc:part")==="upper")return;
 const journalKey=posKey(block,"crop_update_journal");
 const pendingResult=readCropTickJournal(journalKey);
 if(pendingResult.present){
  if(!pendingResult.valid){console.warn("[TFC-Bedrook] invalid crop update journal preserved; simulation paused:",journalKey);return;}
  if(!applyCropTickJournal(block,pendingResult.journal))console.warn("[TFC-Bedrook] crop update journal recovery deferred:",journalKey);
  return;
 }
 const age=block.permutation.getState("tfc:age");
 if(typeof age!=="number")return;
 if(readWorldState(posKey(block,"crop_expired"),false)===true){syncCropConditionState(block,"dead");return;}
 const cropType=block.permutation.getState("tfc:crop_type")??"wheat";
 const profile=CROP_PROFILES[cropType]??CROP_PROFILES.wheat;
 const requestedGameTick=world.getDay()*24000+world.getTimeOfDay();
 const cropClockKey=posKey(block,"crop_last_update");
 const rawLastUpdate=readWorldState(cropClockKey,null);
 const lastUpdate=typeof rawLastUpdate==="number"&&Number.isFinite(rawLastUpdate)&&rawLastUpdate>=0?rawLastUpdate:null;
 const nowGameTick=lastUpdate===null?requestedGameTick:Math.max(lastUpdate,requestedGameTick);
 const elapsedHours=calculateElapsedSoilHours(lastUpdate,nowGameTick);
 if(elapsedHours<=0){
  if(lastUpdate===null&&!writeWorldState(cropClockKey,requestedGameTick))console.warn("[TFC-Bedrook] crop clock initialization deferred:",cropClockKey);
  return;
 }
 let soil,soilBlock;try{soilBlock=block.below();if(!soilBlock)return;soil=readSoil(soilBlock);}catch{return;}
 const nearby=evaluateCropNearbyRequirements(soilBlock,profile.requiresWater,profile.supportRequired);
 const hasWater=profile.requiresWater&&cropType==="rice"?isFreshWaterloggedCrop(block):nearby.hasWater,hasSupport=nearby.hasSupport;
 const upperBlock=profile.twoBlock&&age<2?block.above():null;
 const hasSpace=!profile.twoBlock||age>=2||upperBlock?.isAir===true;
 const evaluation=evaluateCropGrowth(profile,{temperatureC:temperatureAt(block.dimension,block.location)},soil);
 const season=getCropSeasonFromMonthIndex(getTfcCalendarDate(world.getDay()).monthIndex);
 const seasonEvaluation=evaluateCropSeason(profile,season);
 const growing=evaluation.suitable&&seasonEvaluation.canGrow&&hasWater&&hasSupport&&hasSpace&&age<3;
 const healthy=evaluation.healthy;
 let cropLightLevel=null;try{cropLightLevel=block.getLightLevel();}catch{}
 const cropCanGrow=growing&&canCropGrowAtLightLevel(cropLightLevel);
 const growthPoints=cropCanGrow?CROP_GROWTH_POINTS_PER_HOUR*elapsedHours*evaluation.growthMultiplier:0;
 let progress=readCropNumber(block,"crop_progress",0,0,99.999999);
 const growthAllocation=calculateCropGrowthAllocation(age,progress,growthPoints,3,100);
 const growthDelta=growthAllocation.growthDelta;
 const remainingGrowthPoints=growthAllocation.remainingGrowthPoints;
 const hoursToMaturity=cropCanGrow&&evaluation.growthMultiplier>0?remainingGrowthPoints/(CROP_GROWTH_POINTS_PER_HOUR*evaluation.growthMultiplier):elapsedHours;
 const activeGrowthHours=cropCanGrow?Math.min(elapsedHours,hoursToMaturity):0;
 const matureElapsedHours=growing?Math.max(0,elapsedHours-hoursToMaturity):0;
 const absorbed=readWorldState(posKey(block,"crop_absorbed_nutrients"),{nitrogen:0,phosphorus:0,potassium:0});
 // Seasonal dormancy is a true pause: it does not consume NPK or accrue
 // growth-derived expiry while the crop waits for its configured growing season.
 // Other unsuitable conditions continue to use the normal lifecycle accounting.
 const seasonalElapsedHours=seasonEvaluation.canGrow?elapsedHours:0;
 const nutrientCycle=advanceCropNutrientCycle(soil,profile,seasonalElapsedHours,growthDelta,absorbed);
 const growthNutrientCycle=advanceCropNutrientCycle(soil,profile,activeGrowthHours,growthDelta,absorbed);
 const nutrientsForGrowth=CROP_NUTRIENT_DEMAND_TOTALS[cropType]??0;
 const totalGrowthDelta=calculateCropTotalGrowthDelta(seasonalElapsedHours/576,nutrientCycle.totalConsumed,nutrientsForGrowth);
 const activeGrowthTotalDelta=calculateCropTotalGrowthDelta(activeGrowthHours/576,growthNutrientCycle.totalConsumed,nutrientsForGrowth);
 soil=nutrientCycle.soil;
 let quality=readCropNumber(block,"crop_quality",1,0,1);
 let weight=readCropNumber(block,"crop_yield_weight",0,0,1000000);
 const lifecycle=advanceCropLifecycle(Number(readWorldState(posKey(block,"crop_expiry"),0)),elapsedHours,{growing,healthy,mature:age>=3,matureElapsedHours,totalGrowthDelta,growthDelta});
 let nextAge=age;
 if(!lifecycle.expired&&cropCanGrow&&age<3){
  const accumulated=accumulateCropYieldQuality(quality,weight,calculateCropNutrientSatisfaction(growthNutrientCycle.totalAvailable,growthNutrientCycle.totalRequired,growthDelta,activeGrowthTotalDelta),growthDelta);
  quality=accumulated.quality;weight=accumulated.weight;
  const growth=advanceCropGrowthProgress(progress,evaluation.growthMultiplier,CROP_GROWTH_POINTS_PER_HOUR*activeGrowthHours);
  progress=growth.progress;
  soil.hydration=Math.max(0,soil.hydration-2*evaluation.growthMultiplier*activeGrowthHours);
  if(growth.stagesAdvanced>0)nextAge=Math.min(3,age+growth.stagesAdvanced);
 }
 const update={
  version:1,soil,absorbed:nutrientCycle.absorbed,expiry:lifecycle.expiry,expired:lifecycle.expired,
  quality,weight,progress,lastUpdate:nowGameTick,age:nextAge,
  createUpper:profile.twoBlock&&age<2&&nextAge>=2,cropType
 };
 if(!writeWorldState(journalKey,update)){console.warn("[TFC-Bedrook] crop update journal save failed:",journalKey);return;}
 if(!applyCropTickJournal(block,update)){console.warn("[TFC-Bedrook] crop update commit deferred:",journalKey);return;}
 if(!lifecycle.expired&&profile.spreading&&(age>=3||nextAge===3))trySpreadFruit(block,profile);
}
function fireTick(block){const key=posKey(block,"fire");const state=advanceFire(readWorldState(key,{}),20);writeWorldState(key,state);}
function currentAnimalDay(){return world.getDay()+world.getTimeOfDay()/24000;}
function nearbyBreedingPair(block,entityType){
 let male=false,female=false;
 try{
  const nearby=block.dimension.getEntities({type:entityType,location:block.location,maxDistance:6}),profile=ANIMAL_PROFILES[entityType],currentTime=currentAnimalDay();
  for(const entity of nearby){
   let state=animalState(entity);if(!state)continue;
   if(state.sex==="unknown"){const originalState=state;state={...state,sex:profile.fixedSex??(Math.random()<0.5?"male":"female")};if(!saveAnimal(entity,state)){state=originalState;console.warn("[TFC-Bedrook] nest-box sex initialization deferred: animal state save failed");return false;}}
   const lastFedAt=state.lastFedAt>=0?state.lastFedAt:state.lastFedDay;if(!state.isAlive||state.health<=0||state.lifeStage!=="adult"||state.ageDays<(profile?.adultAgeDays??0)||state.familiarity<30||(state.oldDay>=0&&currentTime>state.oldDay)||lastFedAt<0||currentTime-lastFedAt>1)continue;
   if(state.sex==="male")male=true;
   if(state.sex==="female")female=true;
  }
 }catch(error){console.warn("[TFC-Bedrook] nest box nearby breeding-pair scan failed:",error);}
 return male&&female;
}
function nestBoxTick(block){
 const key=posKey(block,"nest_box"),day=currentAnimalDay();
 const stored=readWorldState(key,{eggs:[],lastUpdateDay:day});
 const elapsed=Math.max(0,day-(Number.isFinite(Number(stored.lastUpdateDay))?Number(stored.lastUpdateDay):day));
 let state={...stored,...advanceNestBoxIncubation(stored,elapsed),lastUpdateDay:day};
 for(const egg of [...state.eggs]){
  if(!egg.fertilized||!egg.hatchReady||!["chicken","duck","quail"].includes(egg.species))continue;
  try{
   const entityType="tfc:"+egg.species;
   const hatchLocation={x:block.location.x+0.5,y:block.location.y+0.2,z:block.location.z+0.5};
   // Make hatch retries idempotent: if the entity spawned but the nest state
   // could not be persisted on the previous tick, reuse that child instead
   // of creating a duplicate.
   let priorHatch=null,duplicateCheckAvailable=false;
   try{
    const nearby=block.dimension.getEntities({type:entityType,location:hatchLocation,maxDistance:3});
    priorHatch=nearby.find(candidate=>candidate.getDynamicProperty("tfc:hatched_egg_id")===egg.id)??null;
    duplicateCheckAvailable=true;
   }catch(error){console.warn("[TFC-Bedrook] fauna hatch duplicate check unavailable; hatch deferred:",error);}
   // Fail closed: without a successful duplicate scan, spawning could create a
   // second juvenile after a previous spawn whose nest-state write was interrupted.
   if(!duplicateCheckAvailable)continue;
   let hatchling=priorHatch;
   if(!hatchling){
    hatchling=block.dimension.spawnEntity(entityType,hatchLocation);
    try{hatchling.setDynamicProperty("tfc:hatched_egg_id",egg.id);}
    catch(error){try{hatchling.remove();}catch{}throw error;}
    try{hatchling.triggerEvent("tfc:spawn_baby");}catch(error){try{hatchling.remove();}catch{}throw new Error("hatchling juvenile event failed; hatch deferred: "+String(error));}
    const newbornState=createAnimalOffspringState({familiarity:0},egg.species,"unknown",day);
    if(!saveAnimal(hatchling,newbornState)){try{hatchling.remove();}catch{}throw new Error("hatchling state save failed; hatch deferred");}
   }else{
    // Reapply the juvenile event on recovery: the previous attempt may have spawned
    // the entity but failed before its juvenile state was fully established.
    try{hatchling.triggerEvent("tfc:spawn_baby");}catch(error){throw new Error("existing hatchling juvenile repair failed; hatch deferred: "+String(error));}
    const restoredState=animalState(hatchling)??createAnimalOffspringState({familiarity:0},egg.species,"unknown",day);
    if(!saveAnimal(hatchling,restoredState))throw new Error("existing hatchling state repair failed; hatch deferred");
   }
   state={...state,eggs:consumeHatchedNestBoxEgg(state,egg.id).state.eggs};
  }catch(error){console.warn("[TFC-Bedrook] nest box hatch deferred:",error);}
 }
 writeWorldState(key,state);
}
async function nestBoxInteract(player,block){
 if(!player||!block)return;
 const key=posKey(block,"nest_box"),day=currentAnimalDay();
 const initial=readWorldState(key,{eggs:[],lastUpdateDay:day});
 const eggs=Array.isArray(initial.eggs)?initial.eggs:[];
 const fertilized=eggs.filter(egg=>egg.fertilized);
 const unfertilized=eggs.filter(egg=>!egg.fertilized);
 const progress=fertilized.map(egg=>egg.species+" "+Math.floor(Math.min(100,egg.incubationDays/egg.hatchDays*100))+"%");
 const body="保管中の卵: "+eggs.length+"個\n受精卵: "+fertilized.length+"個\n未受精卵: "+unfertilized.length+"個\n孵化進行度: "+(progress.join(" / ")||"なし")+"\n\n成体のメスが巣箱を見つけると自動で産卵します。近くに成体のオスとメスがいて、両方が十分になつき、前回の給餌から24時間以内なら受精卵になります。";
 const form=new ActionFormData().title("巣箱").body(body).button("未受精卵を1個回収").button("閉じる");
 try{
  const response=await form.show(player);
  if(response.canceled||response.selection!==0)return;
  // The UI is asynchronous: reload the authoritative state after it closes.
  // A laying or incubation tick may have changed the nest while the form was open.
  const current=readWorldState(key,{eggs:[],lastUpdateDay:currentAnimalDay()});
  const available=(Array.isArray(current.eggs)?current.eggs:[]).find(egg=>!egg.fertilized);
  if(!available){player.sendMessage("§e回収できる未受精卵はありません。");return;}
  const result=takeNestBoxEgg(current,available.id);
  if(!result.egg){player.sendMessage("§e卵の状態が変わりました。もう一度確認してください。");return;}
  const next={...current,eggs:result.state.eggs};
  if(!writeWorldState(key,next)){player.sendMessage("§c巣箱の状態を更新できませんでした。");return;}
  block.dimension.spawnItem(new ItemStack("minecraft:egg",1),{x:block.location.x+0.5,y:block.location.y+1,z:block.location.z+0.5});
  player.sendMessage("§a卵を回収しました。");
 }catch(error){player.sendMessage("§e巣箱UIまたは卵の回収に失敗しました。");console.warn("[TFC-Bedrook] nest box collection failed:",error);}
}
function tickArmadilloScuteProduction(entity,state){
 if(entity.typeId!=="tfc:armadillo"||state.lifeStage!=="adult")return;
 let previous=null,clockAdvanced=false;
 try{
  const now=world.getAbsoluteTime();
  previous=entity.getDynamicProperty("tfc:armadillo_last_scute_tick");
  if(!Number.isFinite(Number(previous))){
   const initial=initializeArmadilloScuteClock(now,Math.random());
   entity.setDynamicProperty("tfc:armadillo_last_scute_tick",initial);
   return;
  }
  if(!isArmadilloScuteDue(previous,now))return;
  entity.setDynamicProperty("tfc:armadillo_last_scute_tick",now);
  clockAdvanced=true;
  const dropped=entity.dimension.spawnItem(new ItemStack("minecraft:armadillo_scute",1),entity.location);
  if(!dropped)throw new Error("scute item spawn returned no entity");
 }catch(error){
  if(clockAdvanced){try{entity.setDynamicProperty("tfc:armadillo_last_scute_tick",previous);}catch(rollbackError){console.warn("[TFC-Bedrook] armadillo scute clock rollback failed:",rollbackError);}}
  console.warn("[TFC-Bedrook] armadillo scute production deferred:",error);
 }
}
function animalState(entity){const profile=ANIMAL_PROFILES[entity.typeId];try{const raw=entity.getDynamicProperty("tfc:animal_state");let base={};if(raw!==undefined&&raw!==null&&raw!==""){if(typeof raw!=="string")return null;base=JSON.parse(raw);if(!base||typeof base!=="object"||Array.isArray(base))return null;}const isBaby=entity.hasComponent("minecraft:is_baby");return initializeAnimalLifeStage({...base,species:profile?.speciesId??base.species??entity.typeId.replace(":","_")},{isBaby,adultAgeDays:profile?.adultAgeDays??null,maxUses:profile?.maxUses??Infinity,currentDay:currentAnimalDay()});}catch(error){console.warn("[TFC-Bedrook] animal state read deferred:",entity.typeId,error);return null;}}
function saveAnimal(entity,state){try{entity.setDynamicProperty("tfc:animal_state",JSON.stringify(state));return true;}catch(error){console.warn("[TFC-Bedrook] animal state save:",error);return false;}}
function recoverPendingMilkTransaction(entity){
 let raw;
 try{raw=entity.getDynamicProperty("tfc:milk_transaction");}catch(error){console.warn("[TFC-Bedrook] milk journal read deferred:",error);return false;}
 if(raw===undefined||raw===null||raw==="")return true;
 let journal;
 try{journal=JSON.parse(String(raw));}catch(error){console.warn("[TFC-Bedrook] invalid milk journal; preserving animal state:",error);return false;}
 if(!journal||journal.version!==1||!journal.productState)return false;
 if(!saveAnimal(entity,journal.productState))return false;
 try{entity.setDynamicProperty("tfc:milk_transaction","");return true;}catch(error){console.warn("[TFC-Bedrook] milk journal cleanup deferred:",error);return false;}
}
function recoverPendingBreedingTransaction(entity){
 let raw;
 try{raw=entity.getDynamicProperty("tfc:breeding_transaction");}catch(error){console.warn("[TFC-Bedrook] breeding journal read deferred:",error);return false;}
 if(raw===undefined||raw===null||raw==="")return true;
 let journal;
 try{journal=JSON.parse(String(raw));}catch(error){console.warn("[TFC-Bedrook] invalid breeding journal; preserving entity state:",error);return false;}
 if(!journal||journal.version!==1||typeof journal.partnerId!=="string"||typeof journal.partnerTypeId!=="string"||!journal.femaleState||!journal.partnerState)return false;
 let partner;
 try{partner=entity.dimension.getEntities({type:journal.partnerTypeId}).find(candidate=>candidate.id===journal.partnerId)??null;}catch(error){console.warn("[TFC-Bedrook] breeding partner recovery query deferred:",error);return false;}
 if(!partner)return false;
 if(!saveAnimal(partner,journal.partnerState)||!saveAnimal(entity,journal.femaleState))return false;
 try{entity.setDynamicProperty("tfc:breeding_transaction","");return true;}catch(error){console.warn("[TFC-Bedrook] breeding journal cleanup deferred:",error);return false;}
}
function commitBreedingTransaction(female,male,femaleState,maleState){
 const journal={version:1,partnerId:String(male.id),partnerTypeId:String(male.typeId),femaleState,partnerState:maleState};
 try{female.setDynamicProperty("tfc:breeding_transaction",JSON.stringify(journal));}catch(error){console.warn("[TFC-Bedrook] breeding journal save failed:",error);return false;}
 if(!saveAnimal(male,maleState)||!saveAnimal(female,femaleState))return false;
 try{female.setDynamicProperty("tfc:breeding_transaction","");return true;}catch(error){console.warn("[TFC-Bedrook] breeding journal cleanup deferred:",error);return false;}
}
function consumeDroppedAnimalFood(entity,profile,state){
 const hasOfficialDiet=hasFaunaDiet(profile.speciesId);
 const fallbackItems=hasOfficialDiet?null:(profile.feedItems??[]);
 if((!hasOfficialDiet&&fallbackItems.length===0)||state.hunger<25)return state;
 try{
  const items=entity.dimension.getEntities({type:"minecraft:item",location:entity.location,maxDistance:1.5});
  for(const dropped of items){
   const stack=dropped.getComponent("minecraft:item")?.itemStack;
   if(!stack||stack.amount<1||!(hasOfficialDiet?hasFaunaDietItem(profile.speciesId,stack.typeId):fallbackItems.includes(stack.typeId)))continue;
   let remainder=null;
   if(stack.amount>1){
    try{remainder=entity.dimension.spawnItem(new ItemStack(stack.typeId,stack.amount-1),dropped.location);if(!remainder)continue;}catch(error){console.warn("[TFC-Bedrook] animal feed remainder restore failed:",error);continue;}
   }
   const fedState=grazeAnimal(state,{hungerReduction:35,thirstReduction:3,currentTime:currentAnimalDay()});
   // Save the feeding benefit before consuming the dropped stack.
   if(!saveAnimal(entity,fedState)){try{remainder?.remove();}catch{}return state;}
   try{dropped.kill();}catch(error){
    try{remainder?.remove();}catch(rollbackError){console.warn("[TFC-Bedrook] animal feed remainder rollback failed:",rollbackError);}
    if(!saveAnimal(entity,state))console.warn("[TFC-Bedrook] animal feed rollback failed: dropped item removal was uncertain");
    console.warn("[TFC-Bedrook] animal feed removal failed; feeding benefit rolled back:",error);
    return state;
   }
   return fedState;
  }
 }catch(error){console.warn("[TFC-Bedrook] animal food pickup failed:",error);}
 return state;
}
function findNearbyNestBox(entity,radius=4){
 const base={x:Math.floor(entity.location.x),y:Math.floor(entity.location.y),z:Math.floor(entity.location.z)};
 let nearest=null,best=Infinity;
 for(let x=-radius;x<=radius;x++)for(let z=-radius;z<=radius;z++)for(let y=-2;y<=2;y++){
  if(x*x+z*z+y*y>radius*radius)continue;
  try{
   const block=entity.dimension.getBlock({x:base.x+x,y:base.y+y,z:base.z+z});
   if(block?.typeId!=="tfc:nest_box")continue;
   const distance=x*x+z*z+y*y;
   if(distance<best){best=distance;nearest=block;}
  }catch{}
 }
 return nearest;
}
function layAnimalEgg(entity,state,profile,currentDay){
 if(!profile.eggSpecies||!canLayEgg(state,{currentDay,cooldownDays:profile.eggLayCooldownDays??1,minimumAgeDays:profile.adultAgeDays??0,minimumFamiliarity:profile.productFamiliarityMin??15,maxUses:profile.maxUses??Infinity}))return state;
 const eggUseOptions={maxUses:profile.maxUses??Infinity,oldDayDelay:1+Math.floor(Math.random()*5)};
 const nest=findNearbyNestBox(entity,4);
 if(!nest)return state;
 const key=posKey(nest,"nest_box"),stored=readWorldState(key,{eggs:[],lastUpdateDay:currentDay});
 // Tie the egg token to the last committed lay. If the nest write succeeds
 // but the animal-state save is interrupted, retries keep the same token even
 // after a world-day boundary; committing lastEggAt naturally advances it.
 const eggId="hen-"+encodeURIComponent(String(entity.id))+"-"+String(state.lastEggAt);
 const added=addNestBoxEgg(stored,{id:eggId,species:profile.eggSpecies,laidAtDay:currentDay,fertilized:nearbyBreedingPair(nest,entity.typeId),hatchDays:profile.hatchDays??8});
 if(!added.added){if(added.reason==="duplicate_egg_id"&&(stored.laidEggIds?.includes(eggId)||stored.eggs?.some(egg=>egg.id===eggId)))return recordEggLaid(state,currentDay,eggUseOptions);return state;}
 const next={...stored,eggs:added.state.eggs,lastUpdateDay:currentDay};
 if(!writeWorldState(key,next))return state;
 return recordEggLaid(state,currentDay,eggUseOptions);
}
function runFaunaPredatorPreyInteraction(entity,profile,state,currentDay,nearbySnapshot=null){
 const species=normalizeFaunaSpeciesId(entity.typeId,profile.speciesId);
 const preySpecies=getFaunaPrey(species),predators=getFaunaPredators(species);
 if(!preySpecies.length&&!predators.length)return state;
 const now=system.currentTick,lastAction=Number(entity.getDynamicProperty("tfc:ecology_action_at")??-100000);
 if(now-lastAction<100)return state;
 // One bounded local query serves both hunting and fleeing; avoid one API scan per species.
 let nearby=Array.isArray(nearbySnapshot)?nearbySnapshot:[];
 if(!Array.isArray(nearbySnapshot)){
  try{nearby=entity.dimension.getEntities({location:entity.location,maxDistance:5});}
  catch(error){console.warn("[TFC-Bedrook] fauna local ecology query unavailable:",error);return state;}
 }
 const bySpecies=new Map();
 for(const candidate of nearby){
  if(candidate.id===entity.id)continue;
  const candidateProfile=ANIMAL_PROFILES[candidate.typeId];
  const candidateSpecies=normalizeFaunaSpeciesId(candidate.typeId,candidateProfile?.speciesId);
  if(!candidateSpecies)continue;
  if(!bySpecies.has(candidateSpecies))bySpecies.set(candidateSpecies,[]);
  bySpecies.get(candidateSpecies).push(candidate);
 }
 // Hungry predators make a short-range strike; no pathfinding or world-wide entity scan.
 if(preySpecies.length&&state.hunger>=40){
  for(const prey of preySpecies){
   const target=getNearestFaunaCandidate(entity,bySpecies.get(prey)??[],1.8);
   if(!target)continue;
   const previousState=state;
   try{
    const predationState={...state,hunger:Math.max(0,state.hunger-18)};
    if(!saveAnimal(entity,predationState)){console.warn("[TFC-Bedrook] predation deferred: hunter state save failed");return state;}
    state=predationState;
    const damageApplied=target.applyDamage(3);
    if(damageApplied!==true){
     if(!saveAnimal(entity,previousState))console.warn("[TFC-Bedrook] predation rollback deferred: target rejected damage and hunter state restore failed");
     state=previousState;
     continue;
    }
    try{entity.setDynamicProperty("tfc:ecology_action_at",now);}catch(error){console.warn("[TFC-Bedrook] predation cooldown unavailable:",error);}
    return state;
   }catch(error){
    if(state!==previousState&&!saveAnimal(entity,previousState))console.warn("[TFC-Bedrook] predation rollback deferred: hunter state restore failed");
    state=previousState;
    console.warn("[TFC-Bedrook] fauna predation skipped:",species,prey,error);
   }
  }
 }
 // Prey use a brief knockback when a listed predator is close; throttled per entity.
 for(const predator of predators){
  const threat=getNearestFaunaCandidate(entity,bySpecies.get(predator)??[],5);
  if(!threat)continue;
  try{
   const impulse=getFaunaEscapeImpulse(entity,threat);
   if(impulse)entity.applyKnockback(impulse.horizontalForce,impulse.verticalStrength);
   entity.setDynamicProperty("tfc:ecology_action_at",now);
  }catch(error){console.warn("[TFC-Bedrook] fauna flee response unavailable:",species,predator,error);}
  break;
 }
 return state;
}
function animalTick(entity){
 const profile=ANIMAL_PROFILES[entity.typeId];if(!profile)return;
 let state=animalState(entity);if(!state)return;
 if(!recoverPendingMilkTransaction(entity)||!recoverPendingBreedingTransaction(entity))return;
 state=animalState(entity);if(!state)return;
  try{const health=entity.getComponent("minecraft:health");if(health)state=syncAnimalHealth(state,health.currentValue,health.effectiveMax);}catch{}
  const currentDay=currentAnimalDay(),lastAgeUpdateAt=state.lastAgeUpdateAt>=0?state.lastAgeUpdateAt:currentDay,elapsedAgeDays=Math.max(0,currentDay-lastAgeUpdateAt);
 state.lastAgeUpdateAt=currentDay;
 state=advanceAnimalNeeds(state,elapsedAgeDays,{hungerPerDay:profile.hungerPerDay??8,thirstPerDay:profile.thirstPerDay??(profile.kind==="aquatic"?0:12),healthLossPerDay:profile.healthLossPerDay??2,ageElapsedDays:elapsedAgeDays});
 if(!state.isAlive){if(!saveAnimal(entity,state))return;try{entity.kill();}catch(error){console.warn("[TFC-Bedrook] natural fauna death could not use the Bedrock death pipeline; removing entity as fallback:",entity.typeId,error);try{entity.remove();}catch{}}return;}
 tickArmadilloScuteProduction(entity,state);
 state=advanceAnimalFamiliarityDecay(state,currentDay,{decayLimit:30,decayPerDay:2});
 if(profile.maxUses>0&&state.uses>profile.maxUses&&state.oldDay<0)state.oldDay=currentDay+1+Math.floor(Math.random()*5);
 if(state.oldDay>=0&&currentDay>state.oldDay)state.lifeStage="old";
 state=consumeDroppedAnimalFood(entity,profile,state);
 // Predator/prey interactions are handled by the shared player-centered ecology scheduler.
 const forageNow=system.currentTick,lastForageScan=Number(entity.getDynamicProperty("tfc:forage_scan_at")??-100000);
 const groundForageProfile=getFaunaGroundForageProfile(profile.speciesId??entity.typeId.replace(/^tfc:/,""));
 const grazeBlocks=getFaunaForageBlocks(profile.grazeBlocks);
 const needsWater=state.thirst>0,needsFood=state.hunger>=25;
 const isFoxForager=(profile.speciesId??entity.typeId.replace(/^tfc:/,""))==="fox";
 const hasLocalFoodSource=grazeBlocks.length>0||Boolean(groundForageProfile);
 // Aquatic fauna without terrestrial thirst or forage profiles skip all 27 block reads.
 if((needsWater||(needsFood&&hasLocalFoodSource)||isFoxForager)&&forageNow-lastForageScan>=200){
  try{entity.setDynamicProperty("tfc:forage_scan_at",forageNow);}catch{}
  try{
   const base={x:Math.floor(entity.location.x),y:Math.floor(entity.location.y),z:Math.floor(entity.location.z)};
   let waterNearby=false;const forageCandidates=[],groundForageCandidates=[],foxBerryCandidates=[];
   for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){
    for(const y of [base.y+1,base.y,base.y-1]){
     const b=entity.dimension.getBlock({x:base.x+x,y,z:base.z+z});if(!b)continue;
     if(needsWater&&(b.typeId==="minecraft:water"||b.typeId==="minecraft:flowing_water"))waterNearby=true;
     if(needsFood&&grazeBlocks.includes(b.typeId))forageCandidates.push(b);
     if(needsFood&&groundForageProfile?.blocks.includes(b.typeId))groundForageCandidates.push(b);
     if(isFoxForager&&getFoxForagePlantId(b.typeId))foxBerryCandidates.push(b);
    }
   }
   if(waterNearby&&state.thirst>0){const wateredState=waterAnimal(state,1.5);if(saveAnimal(entity,wateredState))state=wateredState;else console.warn("[TFC-Bedrook] passive animal hydration deferred: state save failed");}
   // Separate the inexpensive local scan from actual plant consumption.
   const lastGraze=Number(entity.getDynamicProperty("tfc:grazed_at")??-100000);
   let grazedThisTick=false;
   if(state.hunger>=25&&forageCandidates.length&&forageNow-lastGraze>=1200){
    const forage=forageCandidates[Math.floor(Math.random()*forageCandidates.length)];
    const previousState=state,fedState=grazeAnimal(state,{hungerReduction:15,currentTime:currentDay});
    if(saveAnimal(entity,fedState)){
     try{
      if(forage.typeId==="minecraft:grass_block")forage.setType("minecraft:dirt");
      else if(forage.typeId==="minecraft:short_grass"||forage.typeId==="minecraft:tall_grass")forage.setType("minecraft:air");
      state=fedState;entity.setDynamicProperty("tfc:grazed_at",forageNow);grazedThisTick=true;
     }catch(error){
      if(!saveAnimal(entity,previousState))console.warn("[TFC-Bedrook] forage rollback failed: animal state restore failed",error);
      else console.warn("[TFC-Bedrook] forage block update failed; animal state restored",error);
     }
    }else console.warn("[TFC-Bedrook] forage deferred: animal state save failed");
   }
   const lastFoxBerryForage=Number(entity.getDynamicProperty("tfc:fox_berry_forage_at")??-100000);
   if(isFoxForager&&foxBerryCandidates.length&&forageNow-lastFoxBerryForage>=1200){
    for(const berryBlock of foxBerryCandidates){
     let lifecycle=null;try{lifecycle=berryBlock.permutation.getState("tfc:lifecycle");}catch{}
     if(lifecycle!=="fruiting")continue;
     if(tryFoxBerryForage(entity,berryBlock)){entity.setDynamicProperty("tfc:fox_berry_forage_at",forageNow);break;}
    }
   }
   const lastGroundForage=Number(entity.getDynamicProperty("tfc:ground_forage_at")??-100000);
   if(!grazedThisTick&&groundForageProfile&&state.hunger>=25&&groundForageCandidates.length&&forageNow-lastGroundForage>=groundForageProfile.cooldownTicks){
    // Ground-pecking is a low-impact food search approximation; it does not destroy grass or alter terrain.
    const groundFedState=grazeAnimal(state,{hungerReduction:groundForageProfile.hungerReduction,currentTime:currentDay});
    if(saveAnimal(entity,groundFedState)){state=groundFedState;entity.setDynamicProperty("tfc:ground_forage_at",forageNow);}
    else console.warn("[TFC-Bedrook] ground forage deferred: animal state save failed");
   }
  }catch(error){console.warn("[TFC-Bedrook] animal forage scan failed:",error);}
 }
 try{const hp=entity.getComponent("minecraft:health");if(hp)hp.setCurrentValue(Math.max(0,hp.effectiveMax*state.health/100));}catch{}
 if(profile.customBreeding&&state.pregnancyDays>0){
  const result=advancePregnancy(state,elapsedAgeDays,profile.gestationDays);state=result.animal;
  if(result.birthReady){
   if(state.birthsRemaining===0){state.birthsRemaining=1;state.birthsTotal=1;if(!saveAnimal(entity,state)){console.warn("[TFC-Bedrook] legacy birth count recovery deferred: parent state save failed");return;}}
   while(state.birthsRemaining>0){
    try{
     const offset=Math.max(0,state.birthsTotal)-state.birthsRemaining;
     const offspringEntityType=state.pregnancyOffspringEntityType??entity.typeId;
     const offspringSpecies=state.pregnancyOffspringSpecies??profile.speciesId;
     const birthToken=String(entity.id)+":"+String(state.lastBreedAt)+":"+String(offset);
     const birthLocation={x:entity.location.x+1+(offset%2)*0.8,y:entity.location.y,z:entity.location.z+Math.floor(offset/2)*0.8};
     // Reuse an already-created offspring if a retry follows an interrupted parent save.
     let baby=null;
     try{
      const nearby=entity.dimension.getEntities({type:offspringEntityType,location:entity.location,maxDistance:8});
      baby=nearby.find(candidate=>candidate.getDynamicProperty("tfc:birth_token")===birthToken)??null;
     }catch(error){console.warn("[TFC-Bedrook] birth duplicate check unavailable; delivery deferred:",error);break;}
     if(!baby){
      baby=entity.dimension.spawnEntity(offspringEntityType,birthLocation);
      try{baby.setDynamicProperty("tfc:birth_token",birthToken);}
      catch(error){try{baby.remove();}catch{}throw error;}
      const birthEvent=offspringEntityType.startsWith("tfc:")?"tfc:spawn_baby":"minecraft:entity_born";
      try{baby.triggerEvent(birthEvent);}catch(error){try{baby.remove();}catch{}throw new Error("offspring juvenile event failed; delivery deferred: "+String(error));}
      const offspringSex=ANIMAL_PROFILES[offspringEntityType]?.fixedSex??(offspringSpecies==="mule"?"male":Math.random()<0.5?"male":"female");
      if(!saveAnimal(baby,createAnimalOffspringState(state,offspringSpecies,offspringSex,currentDay))){try{baby.remove();}catch{}throw new Error("offspring state save failed; delivery deferred");}
     }else{
      // A token-matched entity may have survived an interrupted spawn/event/state write.
      // Reapply the juvenile event before accepting it as a delivered offspring.
      const birthEvent=offspringEntityType.startsWith("tfc:")?"tfc:spawn_baby":"minecraft:entity_born";
      try{baby.triggerEvent(birthEvent);}catch(error){throw new Error("existing offspring juvenile repair failed; delivery deferred: "+String(error));}
     }
     // If an earlier child-state write failed and entity removal also failed,
     // reconstruct only when the property is genuinely absent; never overwrite corrupt data.
     let restoredBabyState=animalState(baby);
     if(!restoredBabyState){
      let rawBabyState;
      try{rawBabyState=baby.getDynamicProperty("tfc:animal_state");}
      catch(error){throw new Error("offspring state read failed; delivery deferred: "+String(error));}
      if(rawBabyState!==undefined&&rawBabyState!==null&&rawBabyState!=="")throw new Error("offspring state is corrupt; delivery deferred without overwrite");
      const recoveredSex=ANIMAL_PROFILES[offspringEntityType]?.fixedSex??(offspringSpecies==="mule"?"male":Math.random()<0.5?"male":"female");
      restoredBabyState=createAnimalOffspringState(state,offspringSpecies,recoveredSex,currentDay);
     }
     if(!saveAnimal(baby,restoredBabyState))throw new Error("offspring state repair failed; delivery deferred");
     state.birthsRemaining-=1;
     if(!saveAnimal(entity,state)){state.birthsRemaining+=1;console.warn("[TFC-Bedrook] birth count commit deferred: parent state save failed");break;}
    }catch(error){console.warn("[TFC-Bedrook] animal birth deferred:",error);break;}
   }
   if(state.birthsRemaining===0){state.pregnancyDays=0;state.fertilized=false;state.pregnancyOffspringSpecies=null;state.pregnancyOffspringEntityType=null;state.birthsTotal=0;}
  }
 }
 if(state.lifeStage==="juvenile"&&profile.adultAgeDays!=null&&state.ageDays>=profile.adultAgeDays){const growthEvent=entity.typeId.startsWith("tfc:")?"tfc:grow_up":"minecraft:ageable_grow_up";try{entity.triggerEvent(growthEvent);if(!entity.hasComponent("minecraft:is_baby"))state.lifeStage="adult";else console.warn("[TFC-Bedrook] fauna growth event did not clear baby component; maturity deferred:",entity.typeId);}catch(error){console.warn("[TFC-Bedrook] fauna growth event failed:",error);}}
 if(state.sex==="unknown"){const originalState=state;state={...state,sex:profile.fixedSex??(Math.random()<0.5?"male":"female")};if(!saveAnimal(entity,state)){state=originalState;return;}}
 state=layAnimalEgg(entity,state,profile,currentDay);
 const breedingDay=world.getDay(),breedingTime=currentAnimalDay();
 if(profile.customBreeding&&state.sex==="female"&&state.ageDays>=profile.adultAgeDays&&state.familiarity>=profile.requiredFamiliarity&&state.pregnancyDays<=0&&!state.fertilized){
  try{
   const nearby=[...entity.dimension.getEntities({type:entity.typeId,location:entity.location,maxDistance:6})];
   if(entity.typeId==="minecraft:horse")nearby.push(...entity.dimension.getEntities({type:"minecraft:donkey",location:entity.location,maxDistance:6}));
   else if(entity.typeId==="minecraft:donkey")nearby.push(...entity.dimension.getEntities({type:"minecraft:horse",location:entity.location,maxDistance:6}));
   for(const partner of nearby){
    if(partner.id===entity.id)continue;
    const other=animalState(partner);if(!other)continue;
    const isMulePair=(state.species==="horse"&&other.species==="donkey")||(state.species==="donkey"&&other.species==="horse");
    const breedingProfile={...profile,currentDay:breedingDay,currentTime:breedingTime,...(isMulePair?{compatibleSpeciesPairs:[["horse","donkey"]],offspringSpecies:"mule",offspringEntityType:"minecraft:mule"}:{})};
    if(!canBreed(state,other,breedingProfile))continue;
    const started=beginPregnancy(state,other,breedingProfile);if(!started.started)continue;
    started.animal.birthsRemaining=getOffspringCount(profile);started.animal.birthsTotal=started.animal.birthsRemaining;
    const oldAgeDelay=1+Math.floor(Math.random()*5);
    const partnerProfile=ANIMAL_PROFILES[partner.typeId];
    const updatedPartner=recordBreedingUse({...other,lastBreedAt:breedingTime},breedingTime,{maxUses:partnerProfile?.maxUses??Infinity,useCost:5,oldDayDelay:oldAgeDelay});
    // A durable female-side journal makes the two entity writes recoverable.
    // If either write is interrupted, the next female tick reapplies both states.
    if(!commitBreedingTransaction(entity,partner,started.animal,updatedPartner))break;
    state=started.animal;
    break;
   }
  }catch(error){console.warn("[TFC-Bedrook] animal breeding transaction deferred:",error);}
 }
 if(!saveAnimal(entity,state))console.warn("[TFC-Bedrook] animal tick state save deferred:",entity.typeId,entity.id);
}
function damageSelectedTool(player){
 const container=inv(player),slot=player.selectedSlotIndex,stack=container?.getItem(slot);
 if(stack?.typeId!=="minecraft:shears")return false;
 try{
  const durability=stack.getComponent("minecraft:durability");
  if(!durability)return false;
  durability.damage+=1;
  container.setItem(slot,durability.damage>=durability.maxDurability?undefined:stack);
  return true;
 }catch(error){console.warn("[TFC-Bedrook] tool durability update failed:",error);return false;}
}
function shearAnimal(player,entity){
 if(!player||!entity)return;
 const profile=ANIMAL_PROFILES[entity.typeId];if(!profile?.wooly)return;
 const state=animalState(entity);if(!state)return;if(!state.isAlive){player.sendMessage("§e死亡した動物からは羊毛を採取できません。");return;}const currentDay=currentAnimalDay(),minimumFamiliarity=profile.productFamiliarityMin??16,cooldown=profile.productCooldownDays??7;
 if(state.lifeStage==="old"||(state.oldDay>=0&&currentDay>state.oldDay)){player.sendMessage("§eこの動物は老齢化し、羊毛を産出できません。");return;}
 if(state.ageDays<(profile.adultAgeDays??0)){player.sendMessage("§eこの動物はまだ成熟していません。");return;}
 if(state.familiarity<=minimumFamiliarity){player.sendMessage("§e羊毛を採取するには、なつき度を"+(minimumFamiliarity+1)+"以上にしてください。");return;}
 const remaining=cooldown-(currentDay-state.lastProductAt);
 if(state.hasProduced&&remaining>0){player.sendMessage("§e羊毛が再生するまであと"+remaining.toFixed(1)+"日です。");return;}
 if(!canProduce(state,{requiredFamiliarity:minimumFamiliarity,cooldownDays:cooldown,currentDay,minimumAgeDays:profile.adultAgeDays??0,minimumHealth:0,maximumHunger:100,maximumThirst:100,maxUses:profile.maxUses??Infinity})){player.sendMessage("§e今は羊毛を採取できません。");return;}
 const amount=state.familiarity>99?2:1;
 const productState=recordProduct(state,currentDay,{maxUses:profile.maxUses??Infinity,oldDayDelay:1+Math.floor(Math.random()*5)});
 if(!saveAnimal(entity,productState)){player.sendMessage("§e動物データを保存できないため、羊毛の採取を延期しました。");return;}
 const container=inv(player),toolSlot=player.selectedSlotIndex,toolBefore=container?.getItem(toolSlot)?.clone();
 if(!damageSelectedTool(player)){saveAnimal(entity,state);player.sendMessage("§cハサミを使用できません。採取状態を元に戻しました。");return;}
 if(!give(player,"tfc:wool",amount)){
  try{if(toolBefore)container.setItem(toolSlot,toolBefore);}catch(error){console.warn("[TFC-Bedrook] shears rollback failed:",error);}
  if(!saveAnimal(entity,state))console.warn("[TFC-Bedrook] wool product rollback could not be persisted:",entity.id);
  player.sendMessage("§e羊毛の受け渡しに失敗したため、採取状態を戻しました。");
  return;
 }
 
 player.sendMessage("§a羊毛を"+amount+"個採取しました。");
}
async function animalInteract(player,entity){
 if(!player||!entity)return;
 const profile=ANIMAL_PROFILES[entity.typeId];if(!profile)return;
 let state=animalState(entity);
  if(!state){player.sendMessage("§e動物データを読み込めないため、状態を保護しています。");return;}
 if(!state.isAlive){player.sendMessage("§e死亡した動物には操作できません。");return;}
 
 if(state.sex==="unknown"){const originalState=state;state={...state,sex:profile.fixedSex??(Math.random()<0.5?"male":"female")};if(!saveAnimal(entity,state)){state=originalState;player.sendMessage("§e性別データを保存できないため、操作を延期しました。");return;}}
 const held=inv(player)?.getItem(player.selectedSlotIndex);
 if(!held){
  const names=Object.fromEntries(Object.entries(ANIMAL_PROFILES).map(([id,p])=>[id,p.displayName]));
  const products=profile.dairy?(entity.typeId==="minecraft:goat"?"\n産出: 山羊乳（メスの成体・空き瓶で採取）":entity.typeId==="tfc:yak"?"\n産出: ヤク乳（メスの成体・空き瓶で採取）":"\n産出: 牛乳（メスの成体・空き瓶で採取）"):profile.wooly?"\n産出: 羊毛（TFC式のハサミ操作、"+profile.productCooldownDays+"日間隔）\n再生待ち: "+(state.hasProduced?Math.max(0,profile.productCooldownDays-(currentAnimalDay()-state.lastProductAt)).toFixed(1)+"日":"未採取"):profile.eggSpecies?"\n産出: 卵（巣箱へ自動産卵）\n産卵間隔: "+(profile.eggLayCooldownDays??0)+"日":"";
  const usesInfo=profile.maxUses>0?"\n繁殖・産出使用回数: "+state.uses+"/"+profile.maxUses+(state.lifeStage==="old"?"（老齢）":state.oldDay>=0?"（老齢化予定: "+state.oldDay+"日）":""):"";
  const status="性別: "+(state.sex==="female"?"メス":state.sex==="male"?"オス":"未確定")+"\n年齢: "+state.ageDays.toFixed(1)+"日 / 成熟目安: "+(profile.adultAgeDays==null?"未設定":profile.adultAgeDays+"日")+"\n空腹: "+Math.floor(state.hunger)+" / 100\n渇き: "+Math.floor(state.thirst)+" / 100\n健康: "+Math.floor(state.health)+" / 100\nなつき度: "+Math.floor(state.familiarity)+" / 100"+usesInfo+(state.pregnancyDays>0?"\n妊娠: "+Math.floor(state.pregnancyDays)+"日":"")+products;
  const feedHint=profile.feedItems.length?"給餌可能: "+profile.feedItems.map(id=>ITEM_LABELS[id]??id).join(" / ")+"\n餌を手に持ってもう一度操作してください。":"この種への手動給餌は未対応です。";
  const form=new ActionFormData().title((names[entity.typeId]??entity.typeId)+"の状態").body(status+"\n\n"+feedHint).button("閉じる");
  try{await form.show(player);}catch(error){player.sendMessage("§e状態を表示できませんでした。");}
  return;
 }
 if(profile.dairy&&held.typeId==="minecraft:glass_bottle"){
  if(state.sex!=="female"){player.sendMessage("§e乳を生産できるのはメスの乳畜だけです。");return;}
  if(entity.hasComponent("minecraft:is_baby")||(profile.adultAgeDays!=null&&state.ageDays<profile.adultAgeDays)){player.sendMessage("§eこの動物はまだ成長中です。");return;}
  const currentDay=currentAnimalDay(),minimumFamiliarity=profile.productFamiliarityMin??0,cooldown=profile.productCooldownDays??1;
  if(state.lifeStage==="old"||(state.oldDay>=0&&currentDay>state.oldDay)){player.sendMessage("§eこの乳畜は老齢化し、乳を産出できません。");return;}
  if(state.familiarity<=minimumFamiliarity){player.sendMessage("§e乳を採取するには、なつき度を"+(minimumFamiliarity+1)+"以上にしてください。");return;}
  const remaining=cooldown-(currentDay-state.lastProductAt);
  if(state.hasProduced&&remaining>0){player.sendMessage("§e次回の乳採取まであと"+remaining.toFixed(1)+"日です。");return;}
  if(state.health<40||state.hunger>60||state.thirst>60){player.sendMessage("§e乳畜の健康・空腹・渇きを回復させてください。");return;}
  if(!canProduce(state,{requiredFamiliarity:minimumFamiliarity,cooldownDays:cooldown,currentDay,requiredSex:"female",minimumAgeDays:profile.adultAgeDays,minimumHealth:40,maximumHunger:60,maximumThirst:60,maxUses:profile.maxUses??Infinity})){player.sendMessage("§e今は乳を採取できません。");return;}
  if(!take(player,"minecraft:glass_bottle",1)){player.sendMessage("§c空き瓶を取り出せません。");return;}
  const productState=recordProduct(state,currentDay,{maxUses:profile.maxUses??Infinity,oldDayDelay:1+Math.floor(Math.random()*5)});
  // Persist an at-most-once journal before changing animal state or delivering milk.
  // If delivery is interrupted, recovery commits the cooldown rather than duplicating milk.
  try{entity.setDynamicProperty("tfc:milk_transaction",JSON.stringify({version:1,productState}));}
  catch(error){if(!give(player,"minecraft:glass_bottle",1))console.warn("[TFC-Bedrook] milk bottle refund failed:",entity.id);player.sendMessage("§e採取記録を保存できないため、乳の採取を延期しました。");return;}
  if(!saveAnimal(entity,productState)){try{entity.setDynamicProperty("tfc:milk_transaction","");}catch{}if(!give(player,"minecraft:glass_bottle",1))console.warn("[TFC-Bedrook] milk bottle refund failed:",entity.id);player.sendMessage("§e動物データを保存できないため、乳の採取を延期しました。");return;}
  if(!give(player,"tfc:milk_bottle",1)){
   if(!give(player,"minecraft:glass_bottle",1))console.warn("[TFC-Bedrook] milk bottle refund failed:",entity.id);
   console.warn("[TFC-Bedrook] milk delivery failed; production cooldown retained to prevent duplicate output:",entity.id);
   player.sendMessage("§e乳の受け渡しに失敗しました。重複防止のため今回の産出記録は維持されます。");
   return;
  }
  try{entity.setDynamicProperty("tfc:milk_transaction","");}
  catch(error){console.warn("[TFC-Bedrook] milk journal cleanup deferred; next tick will safely reapply the same production state:",entity.id,error);}
  player.sendMessage("§a乳を採取しました。");
  return;
 }
 if(held.typeId==="tfc:water_vessel"){
  if(profile.kind==="aquatic"){player.sendMessage("§e水生動物に土器の水を与える必要はありません。");return;}
  if(state.thirst<=0){player.sendMessage("§eこの動物は今、水を必要としていません。");return;}
  if(!give(player,"tfc:fired_vessel",1)){player.sendMessage("§e空の土器を受け取れないため、水やりを中止しました。");return;}
  if(!take(player,"tfc:water_vessel",1)){take(player,"tfc:fired_vessel",1);player.sendMessage("§c水入り土器を取り出せませんでした。");return;}
  const wateredState=waterAnimal(state,40);
  if(!saveAnimal(entity,wateredState)){
   const waterReturned=give(player,"tfc:water_vessel",1),vesselRemoved=take(player,"tfc:fired_vessel",1);
   if(!waterReturned||!vesselRemoved)console.warn("[TFC-Bedrook] animal watering rollback incomplete:",entity.id);
   player.sendMessage("§e動物データを保存できなかったため、水やりを取り消しました。");return;
  }
  state=wateredState;
  player.sendMessage("§b水を与えました。渇き: "+Math.floor(state.thirst)+"/100");
  return;
 }
 if(!profile.feedItems.includes(held.typeId))return;
 const currentDay=world.getDay(),currentTime=currentAnimalDay(),isHungry=canFeedAnimal(state,currentTime);
 if(!isHungry){player.sendMessage("§e前回の給餌から24時間が経過していません。");return;}
 if(!take(player,held.typeId,1))return;
 let healPercent=0;try{const hp=entity.getComponent("minecraft:health");if(hp&&hp.effectiveMax>0)healPercent=100/hp.effectiveMax;}catch{}
 const fedState=feedAnimal(state,6,healPercent,{currentDay,currentTime,adultFamiliarityCap:profile.familiarityCap??100});
 if(!saveAnimal(entity,fedState)){const refunded=give(player,held.typeId,1);if(!refunded)console.warn("[TFC-Bedrook] manual animal feed refund failed:",entity.id,held.typeId);player.sendMessage(refunded?"§e動物データを保存できなかったため、餌を返しました。":"§c動物データの保存に失敗し、餌の返却も完了できませんでした。管理者にログを確認してもらってください。");return;}
 state=fedState;
 if(entity.typeId.startsWith("tfc:"))recordAchievement(player,"world.familiarity");
 player.sendMessage("§a餌を与えました。なつき度: "+Math.floor(state.familiarity));
}

function runFaunaSocialCohesion(entity,profile,nearbySnapshot=null){
 const species=profile.speciesId??entity.typeId.replace(/^tfc:/,"");
 if(!isFaunaSocialSpecies(species))return;
 const now=system.currentTick,last=Number(entity.getDynamicProperty("tfc:social_cohesion_at")??-100000);
 if(now-last<200)return;
 try{entity.setDynamicProperty("tfc:social_cohesion_at",now);}
 catch(error){console.warn("[TFC-Bedrook] fauna social cooldown unavailable:",species,error);return;}
 const range=getFaunaSocialRange(species);
 let nearby=Array.isArray(nearbySnapshot)?nearbySnapshot:[];
 if(!Array.isArray(nearbySnapshot)){
  try{nearby=entity.dimension.getEntities({location:entity.location,maxDistance:range.maximumDistance,families:["animal"]});}
  catch(error){console.warn("[TFC-Bedrook] fauna social query unavailable:",species,error);return;}
 }
 const neighbors=[];
 for(const candidate of nearby){
  if(candidate.id===entity.id)continue;
  const candidateProfile=ANIMAL_PROFILES[candidate.typeId];
  if(!candidateProfile)continue;
  const candidateSpecies=candidateProfile.speciesId??candidate.typeId.replace(/^tfc:/,"");
  if(candidateSpecies!==species)continue;
  neighbors.push({species:candidateSpecies,location:candidate.location});
 }
 const vector=getFaunaCohesionVector(entity.location,neighbors,{species,minimumDistance:range.minimumDistance,maximumDistance:range.maximumDistance});
 if(!vector)return;
 try{
  entity.applyImpulse({x:vector.x*range.impulseScale,y:0,z:vector.z*range.impulseScale});
 }catch(error){console.warn("[TFC-Bedrook] fauna social cohesion skipped:",species,error);}
}

function tickNearbyFaunaEcology(){
 const seen=new Set();
 for(const player of world.getAllPlayers()){
  let nearby=[];
  try{nearby=player.dimension.getEntities({location:player.location,maxDistance:36,families:["animal"]});}
  catch(error){console.warn("[TFC-Bedrook] nearby fauna ecology query skipped:",error);continue;}
  // Vanilla fish are not guaranteed to carry the animal family; include their shared fish family
  // so TFC predators can still recognize cod, salmon, tropical fish and pufferfish.
  try{nearby.push(...player.dimension.getEntities({location:player.location,maxDistance:36,families:["fish"]}));}
  catch(error){console.warn("[TFC-Bedrook] nearby native fish ecology query skipped:",error);}
  // These native aquatic/amphibian entities are not guaranteed to belong to either queried family.
  for(const type of ["minecraft:dolphin","minecraft:turtle","minecraft:frog","minecraft:squid"]){
   try{nearby.push(...player.dimension.getEntities({location:player.location,maxDistance:36,type}));}
   catch(error){console.warn("[TFC-Bedrook] nearby native aquatic fauna query skipped:",type,error);}
  }
  for(const entity of nearby){
   const key=entity.id??entity;
   if(seen.has(key))continue;
   seen.add(key);
   const profile=ANIMAL_PROFILES[entity.typeId];
   if(!profile)continue;
   const dx=entity.location.x-player.location.x,dy=entity.location.y-player.location.y,dz=entity.location.z-player.location.z;
   if(dx*dx+dy*dy+dz*dz>24*24)continue;
   try{const state=animalState(entity);if(!state)continue;runFaunaSocialCohesion(entity,profile,nearby);runFaunaPredatorPreyInteraction(entity,profile,state,currentAnimalDay(),nearby);}
   catch(error){console.warn("[TFC-Bedrook] nearby fauna ecology tick failed:",entity.typeId,error);}
  }
 }
}

let dropRecoveryWorkerActive=false;
function runContainerDropRecoveryWorker(){
 if(dropRecoveryWorkerActive)return;
 dropRecoveryWorkerActive=true;
 void (async()=>{
  try{
   const loaded=loadWorldDropJournal(world);
   if(!["empty","valid"].includes(loaded.status)||!loaded.journal?.entries?.length)return;
   await processDropRecoveryBatch({
    journal:loaded.journal,
    clearSourceState:entry=>{
     try{
      const raw=world.getDynamicProperty(entry.sourceKey);
      if(raw===undefined)return true;
      if(typeof raw!=="string")return false;
      const state=JSON.parse(raw);
      if(!state||typeof state!=="object"||Array.isArray(state))return false;
      if(state._dropBatchId!==entry.batchId)return true;
      return writeWorldState(entry.sourceKey,null);
     }catch(error){
      console.warn("[TFC-Bedrook] recovery source cleanup deferred:",entry.sourceKey,error);
      return false;
     }
    },
    findTaggedDrop:entry=>{
     try{
      const dimension=world.getDimension(entry.dimensionId);
      return dimension.getEntities({type:"minecraft:item",location:entry.location,maxDistance:64})
       .some(entity=>entity.getTags().includes(entry.token));
     }catch(error){console.warn("[TFC-Bedrook] recovery entity lookup deferred:",entry.token,error);return null;}
    },
    spawnTaggedDrop:entry=>{
     let entity;
     try{
      const dimension=world.getDimension(entry.dimensionId);
      const stack=restoreRecoverableItemStack(entry.stack,ItemStack);
      entity=dimension.spawnItem(stack,entry.location);
      if(!entity)return false;
      entity.addTag(entry.token);
      return entity.getTags().includes(entry.token);
     }catch(error){
      if(entity)try{entity.remove();}catch{}
      console.warn("[TFC-Bedrook] recovery spawn/tag failed; no automatic retry:",entry.token,error);
      return false;
     }
    },
    persist:journal=>saveWorldDropJournal(world,journal).saved
   });
  }catch(error){console.warn("[TFC-Bedrook] recovery worker batch failed:",error);}
  finally{dropRecoveryWorkerActive=false;}
 })();
}
export function initializeGameplay(){
 loadTrackedFoodContainers();loadWeatherHistoryLedger();
 system.runInterval(runContainerDropRecoveryWorker,20);world.afterEvents.weatherChange.subscribe(event=>recordWeatherHistoryChange(event.dimension?.id,event.newWeather));
 world.afterEvents.entityPickupItem.subscribe(event=>{const player=event.entity;if(player?.typeId==="minecraft:player")recordCropSeedCriteria(player,event.itemStack?.typeId??null);});
world.afterEvents.entityDie.subscribe(event=>{
 const entity=event.deadEntity;
 if(!entity)return;
 const killer=event.damageSource?.damagingEntity;
 if(killer?.typeId==="minecraft:player"&&ANIMAL_PROFILES[entity.typeId]){
  recordAchievement(killer,"world.hunter");
  if(entity.typeId==="tfc:octopoteuthis")recordAchievement(killer,"world.glow_hunter");
  if(["tfc:black_bear","tfc:grizzly_bear","minecraft:polar_bear"].includes(entity.typeId))recordAchievement(killer,"world.bear_hunter");
 }
 try{
  const drop=getAnimalHideDrop(entity.typeId);
  if(!drop)return;
  const amount=drop.min+Math.floor(Math.random()*(drop.max-drop.min+1));
  entity.dimension.spawnItem(new ItemStack(drop.itemId,amount),entity.location);
 }catch(error){console.warn("[TFC-Bedrook] animal hide drop failed:",error);}
});
world.afterEvents.playerPlaceBlock.subscribe(event=>{
 const player=event.player,placedId=event.block?.typeId;
 if(!player||player.typeId!=="minecraft:player")return;
 if(TFC_FRUIT_TREE_LEAF_BLOCKS.includes(placedId)){
  try{event.block.setPermutation(event.block.permutation.withState("tfc:persistent",true));}
  catch(error){console.warn("[TFC-Bedrook] player-placed fruit leaves persistence deferred:",placedId,error);}
 }
 if(placedId==="tfc:firepit")recordAchievement(player,"story.firepit");
 else if(placedId==="tfc:pot")recordAchievement(player,"story.pot");
 else if(placedId==="tfc:grill")recordAchievement(player,"story.grill");
});
world.afterEvents.playerBreakBlock.subscribe(event=>{
 const brokenId=event.brokenBlockPermutation?.type?.id,player=event.player;if(!player)return;
 if(TFC_PLANTABLE_FRUIT_BUSH_BLOCKS.includes(brokenId)){spawnBreakDrop(player,brokenId,1,event.block.location);try{world.setDynamicProperty(posKey(event.block,"fruit_plant_state"),undefined);}catch(error){console.warn("[TFC-Bedrook] fruit bush break state cleanup deferred:",brokenId,error);}}
 if(TFC_FRUIT_TREE_LEAF_BLOCKS.includes(brokenId)){try{world.setDynamicProperty(posKey(event.block,"fruit_plant_state"),undefined);}catch(error){console.warn("[TFC-Bedrook] fruit tree leaf state cleanup failed:",brokenId,error);}}
 try{
  if(brokenId==="tfc:farmland"||brokenId==="minecraft:farmland"){
   const soilStateKey="tfc:soil:"+player.dimension.id+":"+Math.floor(event.block.location.x)+","+Math.floor(event.block.location.y)+","+Math.floor(event.block.location.z);
   try{world.setDynamicProperty(soilStateKey,undefined);}catch(error){console.warn("[TFC-Bedrook] broken farmland soil metadata cleanup deferred:",soilStateKey,error);}
  }
  const oreDrop=TFC_ORE_BLOCK_DROPS[brokenId];
  if(oreDrop){const amount=oreDrop.minCount+Math.floor(Math.random()*(oreDrop.maxCount-oreDrop.minCount+1));const dropped=player.dimension.spawnItem(new ItemStack(oreDrop.itemId,amount),event.block.location);}
  if(brokenId==="tfc:firepit")player.dimension.spawnItem(new ItemStack("tfc:wood_ash",1),event.block.location);
  if(brokenId==="tfc:pumpkin_fruit")spawnBreakDrop(player,"tfc:pumpkin",1,event.block.location);
  if(brokenId==="tfc:melon_fruit")spawnBreakDrop(player,"tfc:melon",1,event.block.location);
  if(brokenId==="tfc:crop"){
   const permutation=event.brokenBlockPermutation,cropType=permutation?.getState("tfc:crop_type"),profile=CROP_PROFILES[cropType],age=permutation?.getState("tfc:age"),part=permutation?.getState("tfc:part")??"lower";
   let harvestAge=age;
   // Remove fruit tiles owned only by the crop being removed. Preserve any tile
   // that is still adjacent to another mature crop of the same species.
   if(profile?.spreading&&profile.fruitBlock){
    const fruitDirections=[[1,0],[-1,0],[0,1],[0,-1]];
    for(const [dx,dz] of fruitDirections){
     const fruitLocation={x:event.block.location.x+dx,y:event.block.location.y,z:event.block.location.z+dz};
     try{
      const fruit=player.dimension.getBlock(fruitLocation);
      if(fruit?.typeId!==profile.fruitBlock)continue;
      let hasOtherOwner=false,scanComplete=true;
      for(const [ox,oz] of fruitDirections){
       const ownerLocation={x:fruitLocation.x+ox,y:fruitLocation.y,z:fruitLocation.z+oz};
       if(ownerLocation.x===event.block.location.x&&ownerLocation.y===event.block.location.y&&ownerLocation.z===event.block.location.z)continue;
       try{
        const owner=player.dimension.getBlock(ownerLocation);
        if(owner?.typeId==="tfc:crop"&&owner.permutation.getState("tfc:crop_type")===cropType&&owner.permutation.getState("tfc:part")!=="upper"&&owner.permutation.getState("tfc:age")>=3){hasOtherOwner=true;break;}
       }catch{scanComplete=false;break;}
      }
      if(scanComplete&&!hasOtherOwner)fruit.setType("minecraft:air");
     }catch(error){console.warn("[TFC-Bedrook] orphaned crop fruit cleanup deferred:",fruitLocation,error);}
    }
   }
   const breakPlan=resolveTwoBlockCropBreak({part,cropType,age});
   let counterpartReady=true;
   if(profile?.twoBlock){
    const otherLocation={x:event.block.location.x,y:event.block.location.y+breakPlan.counterpartYOffset,z:event.block.location.z};
    let other=null, counterpartReadSucceeded=false;
    try{other=player.dimension.getBlock(otherLocation);counterpartReadSucceeded=true;}
    catch(error){counterpartReady=false;console.warn("[TFC-Bedrook] two-block crop counterpart unavailable; preserving crop metadata and deferring drops:",otherLocation,error);}
    if(counterpartReadSucceeded){
     const counterpart=resolveTwoBlockCropBreak({part,cropType,age,otherCropType:other?.typeId==="tfc:crop"?other.permutation.getState("tfc:crop_type"):null,otherPart:other?.typeId==="tfc:crop"?other.permutation.getState("tfc:part"):null,otherAge:other?.typeId==="tfc:crop"?other.permutation.getState("tfc:age"):age});
     harvestAge=counterpart.harvestAge;
     if(counterpart.counterpartMatches&&other)try{other.setType("minecraft:air");}
     catch(error){counterpartReady=false;console.warn("[TFC-Bedrook] two-block crop counterpart cleanup deferred; preserving crop metadata and drops:",otherLocation,error);}
    }
   }
   const cropAnchorY=event.block.location.y+breakPlan.anchorYOffset;
   const cropAnchor={x:event.block.location.x,y:cropAnchorY,z:event.block.location.z};
   const cropStateKey=(kind)=>"tfc:"+kind+":"+player.dimension.id+":"+Math.floor(cropAnchor.x)+","+Math.floor(cropAnchor.y)+","+Math.floor(cropAnchor.z);
   const cropExpired=readWorldState(cropStateKey("crop_expired"),false)===true;
   const cropQuality=Number(readWorldState(cropStateKey("crop_quality"),1));
   const cropStateKinds=["crop_progress","crop_quality","crop_yield_weight","crop_absorbed_nutrients","crop_expiry","crop_expired","crop_last_update","crop_update_journal","crop_spread_parent","crop_spread_used"];
   if(counterpartReady)for(const kind of cropStateKinds){
    const key=cropStateKey(kind);
    try{world.setDynamicProperty(key,undefined);}catch(error){console.warn("[TFC-Bedrook] crop metadata cleanup deferred:",key,error);}
   }
   if(profile&&counterpartReady){
    if(cropExpired){
     // TFC dead crops always return seed; mature dead crops yield 1-3 seeds.
     const seedCount=harvestAge>=3?1+Math.floor(Math.random()*3):1;
     spawnBreakDrop(player,profile.seed,seedCount,event.block.location);
    }else if(profile.spreading){
     // Spreading plants drop seeds; their separate fruit blocks provide the food.
     spawnBreakDrop(player,profile.seed,1,event.block.location);
    }else{
     if(canHarvestCrop(profile,harvestAge)){
      const quality=cropQuality;
      const pickable=profile.pickable===true;
      const amount=pickable?calculatePickableCropYield(Number.isFinite(quality)?quality:1):calculateStandardCropYield(Number.isFinite(quality)?quality:1);
      const harvestItem=pickable&&harvestAge>=3?"tfc:"+cropType:profile.harvest;
      spawnBreakDrop(player,harvestItem,amount,event.block.location);
     }
     // Seeds are a baseline drop even when the crop is immature or pickable.
     spawnBreakDrop(player,profile.seed,1,event.block.location);
    }
   }
  }
  const seeds=WILD_SEED_DROPS[brokenId];
  const wildCropMonth=getTfcCalendarDate(((world.getDay()%96)+96)%96).monthIndex;
  if(seeds&&isWildCropMatureInMonthIndex(wildCropMonth)&&Math.random()<0.12){const seed=seeds[Math.floor(Math.random()*seeds.length)];const delivered=spawnBreakDrop(player,seed,1,event.block.location);if(delivered){recordAchievement(player,"world.seeds");player.sendMessage("§a野生の種を見つけました: "+seed);}}
 }catch(error){console.warn("[TFC-Bedrook] block-break drops failed:",error);}
});system.beforeEvents.startup.subscribe(event=>{
event.itemComponentRegistry.registerCustomComponent("tfc:open_knapping",{onUse:a=>{if(a.source?.typeId==="minecraft:player")void knap(a.source);}});
event.itemComponentRegistry.registerCustomComponent("tfc:prospect",{onUseOn:a=>{if(a.source?.typeId==="minecraft:player")prospect(a.source,a.block);}});
event.itemComponentRegistry.registerCustomComponent("tfc:small_vessel_use",{onUse:a=>{if(a.source?.typeId==="minecraft:player")void smallVesselUse(a.source);}});event.itemComponentRegistry.registerCustomComponent("tfc:clay_seal",{onUseOn:a=>{const player=a.source,block=a.block;if(player?.typeId!=="minecraft:player"||!block)return;if(block.typeId==="tfc:large_vessel"){sealLargeVesselWithClaySeal(player,block);return;}const container=getBlockInventoryContainer(block);if(!container){player.sendMessage("§cこのブロックは食品を保存できる容器ではありません。");return;}const key=posKey(block,"container_sealed"),sealed=readWorldState(key,false)===true;tickFoodContainerFreshness(container,block.dimension,block.location,system.currentTick,{sealed});if(!writeWorldState(key,!sealed)){player.sendMessage("§c封印状態を保存できませんでした。");return;}trackFoodContainer(block);const nextSealed=!sealed;const title=nextSealed?"食品容器を封印しました":"食品容器を開封しました";const body=(nextSealed?"封印中は食品の腐敗速度が通常の50%になります。":"開封中は通常速度で腐敗します。")+"\n\n"+foodContainerSummary(container);const form=new ActionFormData().title(title).body(body).button("閉じる");void form.show(player).catch(()=>player.sendMessage(title+"\n"+body));}});
event.itemComponentRegistry.registerCustomComponent("tfc:consume_food",{onConsume:(a,p)=>food(a,p.params??{})});
event.itemComponentRegistry.registerCustomComponent("tfc:fill_water_vessel",{onUseOn:a=>{if(a.source?.typeId==="minecraft:player")fillWaterVessel(a.source,a.block);}});
event.itemComponentRegistry.registerCustomComponent("tfc:drink_water",{onUse:a=>{if(a.source?.typeId==="minecraft:player")drinkWaterVessel(a.source);}});
event.itemComponentRegistry.registerCustomComponent("tfc:mix_dough",{onUse:a=>{if(a.source?.typeId==="minecraft:player")mixDough(a.source);}});
function tryFoxBerryForage(entity,block){
 const plantId=getFoxForagePlantId(block?.typeId);
 if(!plantId)return false;
 try{
  const equipment=entity.getComponent("minecraft:equippable");
  if(!equipment||equipment.getEquipment(EquipmentSlot.Mainhand))return false;
  const climate=fruitPlantClimate(block,plantId);
  if(!climate.suitable)return false;
  const key=posKey(block,"fruit_plant_state"),raw=readWorldState(key,null);
  const original=raw??createFruitPlantState(plantId,{day:world.getDay()});
  if(!original)return false;
  const advanced=advanceFruitPlantState(original,world.getDay(),{climateSuitable:true});
  if(!advanced.ok||advanced.state.lifecycle!=="fruiting"||advanced.state.fruitCount<1)return false;
  const harvested=harvestFruitPlant(advanced.state,world.getDay(),1);
  if(!harvested.ok||!writeWorldState(key,harvested.state))return false;
  try{
   equipment.setEquipment(EquipmentSlot.Mainhand,new ItemStack(FRUIT_PLANT_PROFILES[plantId].product,1));
  }catch(error){
   if(!writeWorldState(key,advanced.state))console.warn("[TFC-Bedrook] fox berry forage rollback failed:",key,error);
   syncFruitPlantBlock(block,advanced.state);
   return false;
  }
  syncFruitPlantBlock(block,harvested.state);
  return true;
 }catch(error){console.warn("[TFC-Bedrook] fox berry forage deferred:",error);return false;}
}
function syncFruitPlantBlock(block,state){
 try{
  let permutation=block.permutation.withState("tfc:lifecycle",state.lifecycle).withState("tfc:fruit_count",state.fruitCount);
  if(state.plantId==="banana"){
   const stage=({dormant:"none",healthy:"developing",flowering:"flowering",fruiting:"ripe"})[state.lifecycle]??"none";
   permutation=permutation.withState("tfc:banana_bunch_stage",stage);
  }
  block.setPermutation(permutation);
  return true;
 }catch(error){console.warn("[TFC-Bedrook] fruit plant block-state sync deferred:",block.typeId,error);return false;}
}
function syncBananaStalkDead(block,dead=true){
 const root=bananaStalkRootBlock(block);
 if(!root)return{ok:false,reason:"root_unavailable",rollback:()=>false};
 const segments=[];
 let stage=-1;
 for(let offset=0;offset<9;offset++){
  let segment;
  try{segment=root.dimension.getBlock({x:root.location.x,y:root.location.y+offset,z:root.location.z});}catch{return{ok:false,reason:"scan_failed",rollback:()=>false};}
  if(!segment)return{ok:false,reason:"scan_incomplete",rollback:()=>false};
  if(segment.typeId!=="tfc:plant/banana_plant")break;
  let currentStage;
  try{currentStage=segment.permutation.getState("tfc:banana_stage");}catch{return{ok:false,reason:"stage_unavailable",rollback:()=>false};}
  if(!Number.isInteger(currentStage)||currentStage<0||currentStage>2||currentStage<stage)return{ok:false,reason:"invalid_stage_sequence",rollback:()=>false};
  stage=currentStage;
  segments.push({block:segment,permutation:segment.permutation,stage:currentStage});
  if(offset===8){
   let above;
   try{above=root.dimension.getBlock({x:root.location.x,y:root.location.y+9,z:root.location.z});}catch{return{ok:false,reason:"scan_incomplete",rollback:()=>false};}
   if(above?.typeId==="tfc:plant/banana_plant")return{ok:false,reason:"stalk_too_tall",rollback:()=>false};
  }
 }
 if(segments.length<6||segments[0].stage!==0||segments[segments.length-1].stage!==2||segments.slice(1,-1).some(entry=>entry.stage!==1))return{ok:false,reason:"incomplete_stalk",rollback:()=>false};
 const rollback=()=>{
  let restored=true;
  for(const entry of segments.slice().reverse())try{entry.block.setPermutation(entry.permutation);}catch{restored=false;}
  return restored;
 };
 try{
  for(const entry of segments){
   const next=entry.permutation.withState("tfc:banana_dead",dead);
   entry.block.setPermutation(next);
  }
  return{ok:true,reason:null,rollback};
 }catch(error){
  const restored=rollback();
  console.warn("[TFC-Bedrook] banana stalk state sync failed; rollback:",restored,error);
  return{ok:false,reason:"write_failed",rollback:()=>restored};
 }
}
function fruitPlantHabitatSuitable(block,plantId){
 const profile=FRUIT_PLANT_PROFILES[plantId];
 if(profile?.kind!=="waterlogged_berry_bush")return true;
 try{if(block.isWaterlogged===true)return true;}catch{}
 for(const [dx,dy,dz] of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0],[0,-1,0]]){
  try{const adjacent=block.dimension.getBlock({x:block.location.x+dx,y:block.location.y+dy,z:block.location.z+dz});if(["minecraft:water","minecraft:flowing_water"].includes(adjacent?.typeId))return true;}catch{}
 }
 return false;
}
function bananaStalkRootBlock(block){
 let root=block;
 for(let depth=0;depth<8;depth++){
  let below;
  try{below=block.dimension.getBlock({x:root.location.x,y:root.location.y-1,z:root.location.z});}catch{return null;}
  if(!below)return null;
  if(below.typeId!=="tfc:plant/banana_plant")return root;
  root=below;
 }
 let below;
 try{below=block.dimension.getBlock({x:root.location.x,y:root.location.y-1,z:root.location.z});}catch{return null;}
 if(!below)return null;
 return below.typeId==="tfc:plant/banana_plant"?null:root;
}
function fruitPlantClimate(block,plantId){
 const climateBlock=plantId==="banana"?bananaStalkRootBlock(block):block;
 if(!climateBlock)return{...evaluateFruitPlantClimate(plantId,{temperatureC:NaN,hydration:NaN}),suitable:false,deferred:true,temperatureC:NaN,hydration:NaN,biomeId:"unknown"};
 let biomeId="minecraft:plains";
 try{biomeId=climateBlock.dimension.getBiome(climateBlock.location).id;}catch{}
 const biomeClimate=getBiomeClimateProfile(biomeId);
 const temperatureC=calculateTfcTemperatureAtPosition({averageSeaLevelTemperatureC:biomeClimate.meanAnnualTempC,y:climateBlock.location.y,z:climateBlock.location.z,dayOfYear:world.getDay(),fractionOfDay:0.5,randomA:0.5,randomB:0.5});
 // TFC maps 0..600 mm average rainfall to 0..60 rain hydration; Bedrock biome rainfall remains an approximation.
 let hydration=Math.max(0,Math.min(60,Math.round(composterAverageRainfallMm(biomeId)/10)));
 try{
  const ground=climateBlock.below();
  const saved=ground?readWorldState(soilKey(ground),null):null;
  // Live soil hydration is authoritative. If no soil simulation has been stored
  // yet, use the regional annual-rainfall climate value before biome fallback.
  if(Number.isFinite(saved?.hydration))hydration=Math.max(0,Math.min(100,saved.hydration));
  else if(Number.isFinite(saved?.annualRainfallMm))hydration=Math.max(0,Math.min(60,Math.round(saved.annualRainfallMm/10)));
 }catch{}
 const climate=evaluateFruitPlantClimate(plantId,{temperatureC,hydration});
 const habitatSuitable=fruitPlantHabitatSuitable(block,plantId);
 return{...climate,suitable:climate.suitable&&habitatSuitable,reasons:habitatSuitable?climate.reasons:[...(climate.reasons??[]),"requires_waterlogged_habitat"],habitatSuitable,temperatureC,hydration,biomeId};
}
function fruitTreeAverageTemperatureAt(dimension,location){
 let biomeId="minecraft:plains";
 try{biomeId=dimension.getBiome({x:Math.floor(location.x),y:Math.floor(location.y),z:Math.floor(location.z)}).id;}catch{}
 const biomeClimate=getBiomeClimateProfile(biomeId);
 return adjustTfcAverageTemperatureForElevation(location.y,biomeClimate.meanAnnualTempC);
}
function fruitTreeSaplingStemPosition(block){
 const base=block.location;
 let below;
 try{below=block.dimension.getBlock({x:base.x,y:base.y-1,z:base.z});}catch{return null;}
 if(!below)return null;
 if(below.typeId!=="tfc:fruit_tree_branch")return{x:Math.floor(base.x),y:Math.floor(base.y),z:Math.floor(base.z)};
 for(const direction of ["north","east","south","west"]){
  let connected=false;
  try{connected=below.permutation.getState("tfc:branch_"+direction)===true;}catch{return null;}
  if(!connected)continue;
  const offset=FRUIT_TREE_BRANCH_OFFSETS[direction];
  let cursor={x:Math.floor(base.x)+offset.x,y:Math.floor(base.y)-1,z:Math.floor(base.z)+offset.z};
  let reachedBase=false;
  for(let step=0;step<64;step++){
   let branch;
   try{branch=block.dimension.getBlock(cursor);}catch{return null;}
   if(!branch)return null;
   if(branch.typeId!=="tfc:fruit_tree_branch"){reachedBase=true;break;}
   cursor={x:cursor.x,y:cursor.y-1,z:cursor.z};
  }
  // Do not mistake the safety-limit boundary for the actual trunk base.
  if(!reachedBase)return null;
  return{x:cursor.x,y:cursor.y+1,z:cursor.z};
 }
 return null;
}
function fruitTreeSaplingClimate(block,treeId){
 const stemPos=fruitTreeSaplingStemPosition(block);
 if(!stemPos)return{...evaluateFruitPlantClimate(treeId,{temperatureC:NaN,hydration:NaN}),deferred:true};
 const rootPos={x:stemPos.x,y:stemPos.y-1,z:stemPos.z};
 let rootSoil;
 try{rootSoil=block.dimension.getBlock(rootPos);}catch{}
 if(!rootSoil)return{...evaluateFruitPlantClimate(treeId,{temperatureC:NaN,hydration:NaN}),deferred:true,stemPos};
 let biomeId="minecraft:plains";
 try{biomeId=block.dimension.getBiome(stemPos).id;}catch{}
 const temperatureC=fruitTreeAverageTemperatureAt(block.dimension,stemPos);
 let hydration=Math.max(0,Math.min(60,Math.round(composterAverageRainfallMm(biomeId)/10)));
 try{
  const saved=readWorldState(soilKey(rootSoil),null);
  if(Number.isFinite(saved?.hydration))hydration=Math.max(0,Math.min(100,saved.hydration));
  else if(Number.isFinite(saved?.annualRainfallMm))hydration=Math.max(0,Math.min(60,Math.round(saved.annualRainfallMm/10)));
 }catch{}
 const climate=evaluateFruitPlantClimate(treeId,{temperatureC,hydration});
 return{...climate,temperatureC,hydration,biomeId,stemPos,rootPos};
}
function syncFruitTreeSaplingBlock(block,state){
 try{
  if(block.permutation.getState("tfc:sapling_status")===state.status)return true;
  block.setPermutation(block.permutation.withState("tfc:sapling_status",state.status));
  return true;
 }catch(error){console.warn("[TFC-Bedrook] fruit tree sapling block-state sync deferred:",block.typeId,error);return false;}
}
function fruitTreeSaplingBreak(block){
 const key=posKey(block,"fruit_tree_sapling_state");
 writeWorldState(key,null);
 try{
  block.dimension.spawnItem(new ItemStack(block.typeId,1),{x:block.location.x+0.5,y:block.location.y+0.5,z:block.location.z+0.5});
 }catch(error){console.warn("[TFC-Bedrook] fruit tree sapling drop failed:",block.typeId,error);}
}
const FRUIT_TREE_WOOD=Object.freeze({
 cherry:["minecraft:cherry_log","tfc:plant/cherry_leaves"],
 green_apple:["minecraft:oak_log","tfc:plant/green_apple_leaves"],
 lemon:["minecraft:jungle_log","tfc:plant/lemon_leaves"],
 olive:["minecraft:acacia_log","tfc:plant/olive_leaves"],
 orange:["minecraft:jungle_log","tfc:plant/orange_leaves"],
 peach:["minecraft:birch_log","tfc:plant/peach_leaves"],
 plum:["minecraft:dark_oak_log","tfc:plant/plum_leaves"],
 red_apple:["minecraft:oak_log","tfc:plant/red_apple_leaves"]
});
const FRUIT_TREE_BRANCH_OFFSETS=Object.freeze({
 north:{x:0,y:0,z:-1},east:{x:1,y:0,z:0},south:{x:0,y:0,z:1},west:{x:-1,y:0,z:0},up:{x:0,y:1,z:0},down:{x:0,y:-1,z:0}
});
const FRUIT_TREE_PLANTABLE_SOILS=new Set([
 "minecraft:dirt","minecraft:coarse_dirt","minecraft:rooted_dirt",
 "minecraft:grass_block","minecraft:podzol","minecraft:mycelium",
 "minecraft:farmland","minecraft:mud","tfc:farmland"
]);
function fruitTreeBranchNeighborKind(neighbor){
 if(!neighbor)return "unknown";
 if(neighbor.typeId==="tfc:fruit_tree_branch")return "branch";
 if(neighbor.typeId?.startsWith("tfc:plant/")&&neighbor.typeId.endsWith("_sapling"))return "sapling";
 const id=String(neighbor.typeId??"");
 if(neighbor.isAir===true)return "other";
 if(FRUIT_TREE_PLANTABLE_SOILS.has(id))return "plantable";
 return "other";
}
function fruitTreeBranchCanGrowInto(block){
 return !!block&&(block.isAir===true||TFC_FRUIT_TREE_LEAF_BLOCKS.includes(block.typeId));
}
function tryGrowFruitTreeBranchUpward(block,stemPos,species,stage,saplingCount,growthCarryoverTicks){
 if(stage>=3)return "blocked";
 const dimension=block.dimension,base=block.location;
 const get=(x,y,z)=>dimension.getBlock({x:base.x+x,y:base.y+y,z:base.z+z});
 const above=get(0,1,0),aboveTwo=get(0,2,0);
 if(!above||!aboveTwo)return "defer";
 if(!fruitTreeBranchCanGrowInto(above)||!fruitTreeBranchCanGrowInto(aboveTwo))return "blocked";
 const sideOffsets=[[1,1,0],[-1,1,0],[0,1,1],[0,1,-1]];
 for(const [x,y,z] of sideOffsets){
  const side=get(x,y,z);if(!side)return "defer";
  if(!fruitTreeBranchCanGrowInto(side))return "blocked";
 }
 const below=get(0,-1,0);if(!below)return "defer";
 let canGrowUpward=false;
 if(fruitTreeBranchNeighborKind(below)==="plantable")canGrowUpward=true;
 else if(below.typeId==="tfc:fruit_tree_branch"&&below.permutation.getState("tfc:branch_role")==="body"){
  const belowTwo=get(0,-2,0);if(!belowTwo)return "defer";
  canGrowUpward=belowTwo.typeId!=="tfc:fruit_tree_branch";
 }else if(fruitTreeBranchCanGrowInto(below))canGrowUpward=true;
 if(!canGrowUpward)return "blocked";

 const leafType=FRUIT_TREE_WOOD[species]?.[1];
 const leafPlacements=[];
 if(leafType&&(fruitTreeBranchCanGrowInto(below)||below.typeId==="tfc:fruit_tree_branch")){
  for(const [x,y,z] of [[1,1,0],[-1,1,0],[0,1,1],[0,1,-1],[0,2,0]]){
   const target=get(x,y,z);if(!target)return "defer";
   if(target.isAir===true)leafPlacements.push(target);
  }
 }
 const oldBranchPermutation=block.permutation;
 const oldAboveType=above.typeId;
 const oldAbovePermutation=above.permutation;
 const aboveLeafKey=posKey(above,"fruit_plant_state");
 const oldAboveLeafState=TFC_FRUIT_TREE_LEAF_BLOCKS.includes(oldAboveType)?readWorldState(aboveLeafKey,null):null;
 const childGrowthKey=posKey(above,"fruit_tree_branch_growth");
 const childGrowth=createFruitTreeBranchGrowthState({
  ticksSinceUpdate:growthCarryoverTicks,
  stemPos
 });
 const changedLeaves=[];
 let childChanged=false,branchChanged=false,leafStateCleared=false;
 try{
  if(TFC_FRUIT_TREE_LEAF_BLOCKS.includes(oldAboveType)){
   if(!writeWorldState(aboveLeafKey,null))return "defer";
   leafStateCleared=true;
  }
  childChanged=true;above.setType("tfc:fruit_tree_branch");
  let childPermutation=above.permutation;
  childPermutation=childPermutation.withState("tfc:tree_species",species);
  childPermutation=childPermutation.withState("tfc:branch_stage",stage);
  childPermutation=childPermutation.withState("tfc:branch_role","growing_tip");
  childPermutation=childPermutation.withState("tfc:sapling_count",saplingCount);
  childPermutation=childPermutation.withState("tfc:branch_down",true);
  above.setPermutation(childPermutation);
  let bodyPermutation=oldBranchPermutation.withState("tfc:branch_role","body");
  bodyPermutation=bodyPermutation.withState("tfc:branch_up",true);
  branchChanged=true;block.setPermutation(bodyPermutation);
  for(const target of leafPlacements){
   changedLeaves.push(target);
   target.setType(leafType);
  }
  if(!writeWorldState(childGrowthKey,childGrowth))throw new Error("failed to save new fruit branch growth state");
  if(!writeWorldState(posKey(block,"fruit_tree_branch_growth"),null))throw new Error("failed to clear previous fruit branch growth state");
  return "grown";
 }catch(error){
  for(let i=changedLeaves.length-1;i>=0;i--){try{changedLeaves[i].setType("minecraft:air");}catch{}}
  if(branchChanged){try{block.setPermutation(oldBranchPermutation);}catch{}}
  if(childChanged){
   try{above.setType(oldAboveType);if(oldAboveType!=="minecraft:air")above.setPermutation(oldAbovePermutation);}catch{}
  }
  try{writeWorldState(childGrowthKey,null);}catch{}
  if(leafStateCleared)try{writeWorldState(aboveLeafKey,oldAboveLeafState);}catch{}
  console.warn("[TFC-Bedrook] fruit tree upward growth rolled back:",species,error);
  return "defer";
 }
}
function tryGrowFruitTreeBranchHorizontally(block,stemPos,species,stage,saplingCount,growthCarryoverTicks){
 if(stage>=2)return "blocked";
 const attempts=Math.max(0,saplingCount-stage);
 if(attempts===0)return "blocked";
 const dimension=block.dimension,base=block.location;
 const directions=[
  {name:"north",x:0,z:-1,back:"south",state:"tfc:branch_south"},
  {name:"east",x:1,z:0,back:"west",state:"tfc:branch_west"},
  {name:"south",x:0,z:1,back:"north",state:"tfc:branch_north"},
  {name:"west",x:-1,z:0,back:"east",state:"tfc:branch_east"}
 ];
 const get=(x,y,z)=>dimension.getBlock({x:base.x+x,y:base.y+y,z:base.z+z});
 const candidates=[];
 for(const direction of directions){
  const target=get(direction.x,0,direction.z),below=get(direction.x,-1,direction.z);
  if(!target||!below)return "defer";
  if(!fruitTreeBranchCanGrowInto(target)||!fruitTreeBranchCanGrowInto(below))continue;
  let clear=true;
  for(const side of directions){
   if(side.name===direction.back)continue;
   const neighbor=get(direction.x+side.x,0,direction.z+side.z);
   if(!neighbor)return "defer";
   if(!fruitTreeBranchCanGrowInto(neighbor)){clear=false;break;}
  }
  if(clear)candidates.push({direction,target});
 }
 const selected=candidates.slice(0,attempts);
 if(!selected.length)return "blocked";
 const leafType=FRUIT_TREE_WOOD[species]?.[1];
 const leafTargets=[];
 if(leafType){
  const branchTargetKeys=new Set(selected.map(({direction})=>(base.x+direction.x)+","+(base.y)+","+(base.z+direction.z)));
  for(const {direction} of selected){
   // Match TFC addLeaves: four horizontal neighbors and one above the new branch.
   for(const [x,y,z] of [[direction.x-1,0,direction.z],[direction.x+1,0,direction.z],[direction.x,0,direction.z-1],[direction.x,0,direction.z+1],[direction.x,1,direction.z]]){
    const target=get(x,y,z);if(!target)return "defer";
    const key=(base.x+x)+","+(base.y+y)+","+(base.z+z);
    if(target.isAir===true&&!branchTargetKeys.has(key)&&!leafTargets.includes(target))leafTargets.push(target);
   }
  }
 }
 const oldPermutation=block.permutation;
 const oldGrowthKey=posKey(block,"fruit_tree_branch_growth");
 const changedBranches=[],changedLeaves=[];
 const childGrowthKeys=[];
 try{
  for(const {direction,target} of selected){
   const key=posKey(target,"fruit_tree_branch_growth");
   childGrowthKeys.push(key);
   changedBranches.push({target,type:target.typeId,permutation:target.permutation});
   target.setType("tfc:fruit_tree_branch");
   let child=target.permutation;
   child=child.withState("tfc:tree_species",species);
   child=child.withState("tfc:branch_stage",stage+1);
   child=child.withState("tfc:branch_role","growing_tip");
   child=child.withState("tfc:sapling_count",saplingCount);
   child=child.withState("tfc:branch_down",true);
   child=child.withState(direction.state,true);
   target.setPermutation(child);
   const carried=createFruitTreeBranchGrowthState({
    ticksSinceUpdate:growthCarryoverTicks,
    stemPos
   });
   if(!writeWorldState(key,carried))throw new Error("failed to save horizontal branch growth state");
  }
  for(const leaf of leafTargets){
   changedLeaves.push({block:leaf,type:leaf.typeId,permutation:leaf.permutation});
   leaf.setType(leafType);
  }
  let body=oldPermutation.withState("tfc:branch_role","body");
  for(const {direction} of selected){
   const state=direction.name==="north"?"tfc:branch_north":direction.name==="east"?"tfc:branch_east":direction.name==="south"?"tfc:branch_south":"tfc:branch_west";
   body=body.withState(state,true);
  }
  block.setPermutation(body);
  if(!writeWorldState(oldGrowthKey,null))throw new Error("failed to clear previous branch growth state");
  return "grown";
 }catch(error){
  for(let i=changedLeaves.length-1;i>=0;i--){try{changedLeaves[i].block.setType(changedLeaves[i].type);if(changedLeaves[i].type!=="minecraft:air")changedLeaves[i].block.setPermutation(changedLeaves[i].permutation);}catch{}}
  for(let i=changedBranches.length-1;i>=0;i--){try{changedBranches[i].target.setType(changedBranches[i].type);if(changedBranches[i].type!=="minecraft:air")changedBranches[i].target.setPermutation(changedBranches[i].permutation);}catch{}}
  for(const key of childGrowthKeys){try{writeWorldState(key,null);}catch{}}
  try{block.setPermutation(oldPermutation);}catch{}
  console.warn("[TFC-Bedrook] fruit tree horizontal growth rolled back:",species,error);
  return "defer";
 }
}
function fruitTreeBranchTick(block){
 try{
  const base=block.location,dimension=block.dimension;
  const growthKey=posKey(block,"fruit_tree_branch_growth");
  const branchRole=String(block.permutation.getState("tfc:branch_role")??"body");
  const isGrowingTip=branchRole==="growing_tip";
  const savedGrowth=readWorldState(growthKey,{ticksSinceUpdate:0,stemPos:null});
  const growthState=isGrowingTip?advanceFruitTreeBranchGrowthState(savedGrowth,1200):savedGrowth;
  if(isGrowingTip&&!writeWorldStateIfChanged(growthKey,growthState))return;
  let completedGrowthCycles=0,growthCarryoverTicks=0;
  if(isGrowingTip){
   const stemPos=growthState.stemPos;
   const species=String(block.permutation.getState("tfc:tree_species")??"");
   const climateProfile=FRUIT_PLANT_CLIMATE_PROFILES[species];
   if(!stemPos||!climateProfile)return;
   try{
    const rootSoil=dimension.getBlock({x:stemPos.x,y:stemPos.y-1,z:stemPos.z});
    if(!rootSoil)return;
    const soil=readSoil(rootSoil);
    const temperatureC=fruitTreeAverageTemperatureAt(dimension,stemPos);
    const climate=evaluateFruitTreeBranchClimate({
     hydration:soil.hydration,temperature:temperatureC,
     range:{
      minHydration:climateProfile.minHydration??0,
      maxHydration:climateProfile.maxHydration??100,
      minTemperature:climateProfile.minTemperatureC,
      maxTemperature:climateProfile.maxTemperatureC
     }
    });
    if(climate.status==="defer")return;
    if(climate.resetGrowthCounter){
     writeWorldStateIfChanged(growthKey,resetFruitTreeBranchGrowthState(growthState));
     return;
    }
    const consumedGrowth=consumeFruitTreeBranchGrowthCycles(growthState,FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS);
    completedGrowthCycles=consumedGrowth.cycles;
    growthCarryoverTicks=consumedGrowth.state.ticksSinceUpdate+FRUIT_TREE_BRANCH_GROWTH_INTERVAL_TICKS*Math.max(0,completedGrowthCycles-1);
   }catch(error){
    console.warn("[TFC-Bedrook] fruit tree climate sample deferred:",error);
    return;
   }
  }
  const get=(offset)=>dimension.getBlock({x:base.x+offset.x,y:base.y+offset.y,z:base.z+offset.z});
  const sampled={};
  for(const [direction,offset] of Object.entries(FRUIT_TREE_BRANCH_OFFSETS)){
   const neighbor=get(offset);if(!neighbor)return;
   sampled[direction]={kind:fruitTreeBranchNeighborKind(neighbor),belowKind:"unknown",beyondKind:"unknown"};
   if(["north","east","south","west"].includes(direction)&&neighbor.typeId==="tfc:fruit_tree_branch"){
    const below=get({x:offset.x,y:-1,z:offset.z});
    const beyond=get({x:offset.x*2,y:0,z:offset.z*2});
    if(!below||!beyond)return;
    sampled[direction].belowKind=fruitTreeBranchNeighborKind(below);
    sampled[direction].beyondKind=fruitTreeBranchNeighborKind(beyond);
   }
  }
  if(!canFruitTreeBranchSurvive(sampled)){
   writeWorldState(growthKey,null);
   block.setType("minecraft:air");
   return;
  }
  const current=block.permutation;
  const branchStage=current.getState("tfc:branch_stage");
  const saplingCount=current.getState("tfc:sapling_count");
  const treeSpecies=current.getState("tfc:tree_species");
  const next=createFruitTreeBranchBlockStates({neighbors:sampled,branchStage,saplingCount,treeSpecies});
  let permutation=current;
  for(const [state,value] of Object.entries(next)){
   if(permutation.getState(state)!==value)permutation=permutation.withState(state,value);
  }
  if(permutation!==current)block.setPermutation(permutation);
  if(isGrowingTip&&completedGrowthCycles>0){
   const result=tryGrowFruitTreeBranchUpward(block,growthState.stemPos,String(treeSpecies??""),Number(branchStage)||0,Number(saplingCount)||0,growthCarryoverTicks);
   if(result==="defer")return;
   if(result==="grown")return;
   const horizontal=tryGrowFruitTreeBranchHorizontally(block,growthState.stemPos,String(treeSpecies??""),Number(branchStage)||0,Number(saplingCount)||0,growthCarryoverTicks);
   if(horizontal==="defer")return;
   if(horizontal==="grown")return;
   // TFC settles branches that can no longer extend or split.
   const settled=block.permutation.withState("tfc:branch_role","body");
   block.setPermutation(settled);
   writeWorldState(growthKey,null);
  }
 }catch(error){console.warn("[TFC-Bedrook] fruit tree branch state sync deferred:",error);}
}
function fruitTreeBranchBreak(block){
  try{writeWorldState(posKey(block,"fruit_tree_branch_growth"),null);}
  catch(error){console.warn("[TFC-Bedrook] fruit tree branch state cleanup failed:",error);}
}
function growFruitTreeBranchStructure(block,treeId){
 const dimension=block.dimension,base=block.location;
 const species=FRUIT_TREE_WOOD[treeId]?treeId:"";
 if(!species)return false;
 const current=dimension.getBlock({x:base.x,y:base.y,z:base.z});
 if(!current||current.typeId!==block.typeId)return false;
 const oldType=current.typeId,oldPermutation=current.permutation;
 const growthKey=posKey(current,"fruit_tree_branch_growth");
 const growthState=createFruitTreeBranchGrowthState({
  ticksSinceUpdate:0,stemPos:{x:base.x,y:base.y,z:base.z}
 });
 // TFC ground saplings normally carry one sapling; on tree creation they
 // gain a second with a 50% random roll. Bedrock sapling blocks have no stack
 // state, so reproduce that default distribution here.
 const below=dimension.getBlock({x:base.x,y:base.y-1,z:base.z});
 const initialBranchState=createFruitTreeSaplingMatureBranchState({
  onBranch:below?.typeId==="tfc:fruit_tree_branch",
  randomValue:Math.random()
 });
 try{
  // Official TFC starts with one growing branch at the sapling position;
  // the trunk and lateral branches emerge over successive growth cycles.
  current.setType("tfc:fruit_tree_branch");
  let branch=current.permutation;
  branch=branch.withState("tfc:tree_species",species);
  branch=branch.withState("tfc:branch_stage",initialBranchState.branchStage);
  branch=branch.withState("tfc:branch_role","growing_tip");
  branch=branch.withState("tfc:sapling_count",initialBranchState.saplingCount);
  branch=branch.withState("tfc:branch_down",true);
  current.setPermutation(branch);
  if(!writeWorldState(growthKey,growthState))throw new Error("failed to initialize fruit tree branch growth state");
  return true;
 }catch(error){
  try{writeWorldState(growthKey,null);}catch{}
  try{current.setType(oldType);current.setPermutation(oldPermutation);}catch(rollbackError){
   console.warn("[TFC-Bedrook] fruit tree sapling rollback failed:",treeId,rollbackError);
  }
  console.warn("[TFC-Bedrook] fruit tree initial branch placement deferred:",treeId,error);
  return false;
 }
}
function growFruitTreeStructure(block,treeId){
 const wood=FRUIT_TREE_WOOD[treeId];if(!wood)return false;
 const [logId,leafId]=wood;const base=block.location;const dimension=block.dimension;
 const layout=getFruitTreeStructureLayout(treeId);
 const logPositions=[...layout.trunk,...layout.branches];
 const leafPositions=layout.leaves;
 const positions=[...logPositions.filter(p=>p.y!==0).map(p=>({...p,type:logId})),...leafPositions.map(p=>({...p,type:leafId}))];
 const placements=[],placed=[];
 try{
  const saplingBlock=dimension.getBlock({x:base.x,y:base.y,z:base.z});
  if(!saplingBlock||saplingBlock.typeId!==block.typeId)return false;
  // The sapling position is the trunk base: replace it with the first log,
  // while every other target must be clear before any mutation begins.
  const baseLog=logPositions.find(p=>p.y===0);
  if(!baseLog)return false;
  placements.push({block:saplingBlock,type:logId,rollbackType:block.typeId});
  // Resolve and validate every target before changing any block. Keep the block
  // handles so the commit and rollback never re-query across chunk boundaries.
  for(const p of positions){
   const target=dimension.getBlock({x:base.x+p.x,y:base.y+p.y,z:base.z+p.z});
   if(!target||!target.isAir)return false;
   placements.push({block:target,type:p.type,rollbackType:"minecraft:air"});
  }
  for(const placement of placements){
   // Register rollback before mutation: an API call may throw after partially
   // applying a block change, so the current target must also be restored.
   placed.push(placement);
   placement.block.setType(placement.type);
  }
  return true;
 }catch(error){
  for(let i=placed.length-1;i>=0;i--){
   try{placed[i].block.setType(placed[i].rollbackType);}
   catch(rollbackError){console.warn("[TFC-Bedrook] fruit tree rollback failed:",treeId,rollbackError);}
  }
  console.warn("[TFC-Bedrook] fruit tree structure growth deferred:",treeId,error);return false;
 }
}
function fruitTreeSaplingBranchSupport(block){
 const below=block.dimension.getBlock({x:block.location.x,y:block.location.y-1,z:block.location.z});
 if(!below)return null;
 if(below.typeId!=="tfc:fruit_tree_branch")return canFruitTreeSaplingSurviveOnSoil({soilBlockId:below.typeId});
 const branchConnections={
  north:below.permutation.getState("tfc:branch_north")===true,
  east:below.permutation.getState("tfc:branch_east")===true,
  south:below.permutation.getState("tfc:branch_south")===true,
  west:below.permutation.getState("tfc:branch_west")===true
 };
 return canFruitTreeSaplingSurviveOnBranch({
  branchStage:below.permutation.getState("tfc:branch_stage"),
  branchConnections
 });
}
function removeUnsupportedFruitTreeSapling(block){
 const key=posKey(block,"fruit_tree_sapling_state");
 writeWorldState(key,null);
 try{
  const location=block.location;
  const itemId=block.typeId;
  block.setType("minecraft:air");
  block.dimension.spawnItem(new ItemStack(itemId,1),{x:location.x+0.5,y:location.y+0.5,z:location.z+0.5});
 }catch(error){console.warn("[TFC-Bedrook] unsupported fruit sapling cleanup deferred:",block.typeId,error);}
}
function fruitTreeSaplingTick(block,params={}){
 const treeId=String(params.treeId??"");
 const profile=FRUIT_PLANT_PROFILES[treeId];
 if(!profile||profile.kind!=="fruit_tree")return;
 const branchSupport=fruitTreeSaplingBranchSupport(block);
 if(branchSupport===false){removeUnsupportedFruitTreeSapling(block);return;}
 if(branchSupport===null)return;
 const climate=fruitTreeSaplingClimate(block,treeId);
 if(climate.deferred)return;
 const key=posKey(block,"fruit_tree_sapling_state");
 const raw=readWorldState(key,null);
 let state=raw===null?createFruitTreeSaplingState(treeId,{plantedDay:world.getDay()}):raw;
 if(!validateFruitTreeSaplingState(state)||state.treeId!==treeId){
  console.warn("[TFC-Bedrook] fruit tree sapling state invalid:",key);return;
 }
 const advanced=advanceFruitTreeSaplingState(state,world.getDay(),{climateSuitable:climate.suitable});
 if(!advanced.ok){console.warn("[TFC-Bedrook] fruit tree sapling update rejected:",key,advanced.reason);return;}
 state=advanced.state;
 if((raw===null||advanced.changed)&&!writeWorldState(key,state))return;
 if(state.status==="mature"){if(growFruitTreeBranchStructure(block,treeId))writeWorldState(key,null);return;}
 syncFruitTreeSaplingBlock(block,state);
}
function fruitTreeSaplingInteract(player,block,params={}){
 if(!player||player.typeId!=="minecraft:player")return;
 const treeId=String(params.treeId??"");
 const profile=FRUIT_PLANT_PROFILES[treeId];
 if(!profile||profile.kind!=="fruit_tree")return;
 const climate=fruitTreeSaplingClimate(block,treeId);
 if(climate.deferred){player.sendMessage("§7幹の根元の気候データを読み取れません。次回の更新で再試行します。");return;}
 const key=posKey(block,"fruit_tree_sapling_state");
 const raw=readWorldState(key,null);
 const state=raw===null?createFruitTreeSaplingState(treeId,{plantedDay:world.getDay()}):raw;
 if(!validateFruitTreeSaplingState(state)||state.treeId!==treeId){player.sendMessage("§c果樹苗木のデータが不正です。");return;}
 const advanced=advanceFruitTreeSaplingState(state,world.getDay(),{climateSuitable:climate.suitable});
 if(!advanced.ok){player.sendMessage("§e苗木の成長状態を更新できません。");return;}
 if((raw===null||advanced.changed)&&!writeWorldState(key,advanced.state)){player.sendMessage("§c苗木データの保存に失敗しました。");return;}
 if(advanced.state.status==="mature"){if(growFruitTreeBranchStructure(block,treeId)){writeWorldState(key,null);player.sendMessage("§a果樹が成熟し、樹木に成長しました。");return;}player.sendMessage("§e周囲に空間がないため、樹木化を保留しています。");return;}
 syncFruitTreeSaplingBlock(block,advanced.state);
 const labels={growing:"成長中",mature:"成長完了",dead:"枯死"};
 player.sendMessage("§7"+(labels[advanced.state.status]??"状態不明")+"。累積成長日数: "+advanced.state.accumulatedGrowthDays+"/"+advanced.state.growthDays+"。");
 if(!climate.suitable)player.sendMessage("§7現在の気候は適合していません。気温 "+climate.temperatureC.toFixed(1)+"°C / 水分 "+Math.floor(climate.hydration)+"%。");
}
function trySpreadBerryBush(block,plantId,profile,state){
 if(profile?.kind!=="spreading_berry_bush"||!Number.isInteger(profile.maxHeight)||state?.lifecycle==="dormant")return false;
 // Most ticks should exit before neighbor and climate queries; keep spread probability unchanged.
 if(Math.random()>=0.001)return false;
 const bushId=block.typeId;
 const soilIds=["tfc:farmland","minecraft:farmland","minecraft:dirt","minecraft:grass_block","minecraft:coarse_dirt","minecraft:podzol","minecraft:moss_block"];
 let height=1;
 try{
  for(let y=1;y<profile.maxHeight;y++){
   const above=block.dimension.getBlock({x:block.location.x,y:block.location.y+y,z:block.location.z});
   if(above?.typeId!==bushId)break;height++;
  }
  for(let y=1;y<profile.maxHeight&&height<profile.maxHeight;y++){
   const below=block.dimension.getBlock({x:block.location.x,y:block.location.y-y,z:block.location.z});
   if(below?.typeId!==bushId)break;height++;
  }
 }catch{return false;}
 const candidates=[];
 const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
 for(const [dx,dz] of dirs){
  try{
   const target=block.dimension.getBlock({x:block.location.x+dx,y:block.location.y,z:block.location.z+dz});
   if(!target?.isAir)continue;
   const soil=target.below();
   if(!soilIds.includes(soil?.typeId))continue;
   // New berry bushes must meet the same local temperature and hydration
   // limits as an established plant; suitable soil type alone is insufficient.
   const candidateClimate=fruitPlantClimate(target,plantId);
   if(candidateClimate.suitable)candidates.push(target);
  }catch{}
 }
 if(height<profile.maxHeight){
  try{
   const above=block.dimension.getBlock({x:block.location.x,y:block.location.y+1,z:block.location.z});
   if(above?.isAir&&fruitPlantClimate(above,plantId).suitable)candidates.push(above);
  }catch{}
 }
 if(candidates.length===0)return false;
 try{candidates[Math.floor(Math.random()*candidates.length)].setType(bushId);return true;}
 catch(error){console.warn("[TFC-Bedrook] berry bush spread deferred:",plantId,error);return false;}
}
function fruitTreeLeafSupportTick(block){
 try{
  const persistent=block.permutation.getState("tfc:persistent");
  if(persistent===true)return true;
  const adjacentBranches=[];
  for(const offset of Object.values(FRUIT_TREE_BRANCH_OFFSETS)){
   const neighbor=block.dimension.getBlock({x:block.location.x+offset.x,y:block.location.y+offset.y,z:block.location.z+offset.z});
   if(!neighbor)return null;
   adjacentBranches.push(neighbor.typeId==="tfc:fruit_tree_branch");
  }
  const supported=evaluateFruitTreeLeafSupport({persistent,adjacentBranches});
  if(supported===false){
   block.setType("minecraft:air");
   try{world.setDynamicProperty(posKey(block,"fruit_plant_state"),undefined);}
   catch(error){console.warn("[TFC-Bedrook] unsupported fruit leaf state cleanup deferred:",block.typeId,error);}
  }
  return supported;
 }catch(error){console.warn("[TFC-Bedrook] fruit leaf support check deferred:",block.typeId,error);return null;}
}
function fruitPlantTick(block,params={}){
 const plantId=String(params.plantId??"");
 if(!FRUIT_PLANT_PROFILES[plantId])return;
 if(plantId==="banana"){
  try{if(block.permutation.getState("tfc:banana_stage")!==2||block.permutation.getState("tfc:banana_dead")===true)return;}catch{return;}
 }
 if(TFC_FRUIT_TREE_LEAF_BLOCKS.includes(block.typeId)&&fruitTreeLeafSupportTick(block)!==true)return;
 const climate=fruitPlantClimate(block,plantId);
 if(plantId==="banana"&&climate.deferred)return;
 if(plantId==="banana"&&!climate.suitable){const result=syncBananaStalkDead(block,true);if(!result.ok)console.warn("[TFC-Bedrook] banana climate death deferred:",result.reason);return;}
 const key=posKey(block,"fruit_plant_state");
 const raw=readWorldState(key,null);
 let state=raw===null?createFruitPlantState(plantId,{day:world.getDay()}):raw;
 if(!state){console.warn("[TFC-Bedrook] fruit plant state initialization failed:",key);return;}
 const advanced=advanceFruitPlantState(state,world.getDay(),{climateSuitable:climate.suitable});
 if(!advanced.ok){console.warn("[TFC-Bedrook] fruit plant state update rejected:",key,advanced.reason);return;}
 state=advanced.state;
 if((raw===null||advanced.changed)&&!writeWorldState(key,state))return;
 syncFruitPlantBlock(block,state);
 const profile=FRUIT_PLANT_PROFILES[plantId];
 if(profile?.kind==="spreading_berry_bush"&&(state.lifecycle==="healthy"||state.lifecycle==="fruiting"))trySpreadBerryBush(block,plantId,profile,state);
}
function fruitPlantInteract(player,block,params={}){
 if(!player||player.typeId!=="minecraft:player")return;
 const plantId=String(params.plantId??"");
 const profile=FRUIT_PLANT_PROFILES[plantId];
 if(!profile)return;
 if(plantId==="banana"){
  try{if(block.permutation.getState("tfc:banana_stage")!==2||block.permutation.getState("tfc:banana_dead")===true)return;}catch{return;}
 }
 const climate=fruitPlantClimate(block,plantId);
 if(plantId==="banana"&&climate.deferred){player.sendMessage("§7株の位置や気候情報を確認できないため、処理を保留しました。");return;}
 const key=posKey(block,"fruit_plant_state");
 const raw=readWorldState(key,null);
 let state=raw===null?createFruitPlantState(plantId,{day:world.getDay()}):raw;
 if(!state){player.sendMessage("§c果樹データを初期化できません。");return;}
 const advanced=advanceFruitPlantState(state,world.getDay(),{climateSuitable:climate.suitable});
 if(!advanced.ok){player.sendMessage("§e果樹データを確認できません。");return;}
 state=advanced.state;
 if(raw===null||advanced.changed){
  if(!writeWorldState(key,state)){player.sendMessage("§c果樹データの保存に失敗しました。");return;}
 }
 if(!climate.suitable){
  if(plantId==="banana"){const result=syncBananaStalkDead(block,true);if(!result.ok)player.sendMessage("§e株全体の状態更新を保留しました。");}
  player.sendMessage("§7この植物の気候条件に適していません。（気温 "+climate.temperatureC.toFixed(1)+"°C / 水分 "+Math.floor(climate.hydration)+"%）");
  syncFruitPlantBlock(block,state);
  return;
 }
 if(state.lifecycle!=="fruiting"||state.fruitCount<1){
  const labels={dormant:"休眠中",healthy:"成長中",flowering:"開花中",fruiting:"結実中"};
  player.sendMessage("§7この植物は現在"+(labels[state.lifecycle]??"成長中")+"です。");
  syncFruitPlantBlock(block,state);
  return;
 }
 const harvestYield=Math.max(1,Math.floor(Number(profile.harvestYield)||1));
 const harvested=harvestFruitPlant(state,world.getDay(),harvestYield);
 if(!harvested.ok){player.sendMessage("§eまだ収穫できません。");return;}
 if(!writeWorldState(key,harvested.state)){player.sendMessage("§c収穫状態の保存に失敗しました。");return;}
 const bananaDeath=plantId==="banana"?syncBananaStalkDead(block,true):null;
 if(bananaDeath&&!bananaDeath.ok){writeWorldState(key,state);player.sendMessage("§c株全体を安全に更新できないため収穫を中止しました。");return;}
 if(!give(player,profile.product,harvestYield)){
  if(!writeWorldState(key,state))console.warn("[TFC-Bedrook] fruit harvest rollback failed:",key);
  if(bananaDeath&&!bananaDeath.rollback())console.warn("[TFC-Bedrook] banana stalk rollback failed");
  syncFruitPlantBlock(block,state);
  player.sendMessage("§cインベントリに空きがないため収穫できません。");
  return;
 }
 syncFruitPlantBlock(block,harvested.state);
 player.sendMessage("§a"+profile.product+"を"+harvestYield+"個収穫しました。");
}

event.blockComponentRegistry.registerCustomComponent("tfc:fruit_plant",{onTick:a=>fruitPlantTick(a.block,a.params??{}),onPlayerInteract:a=>fruitPlantInteract(a.player,a.block,a.params??{})});
event.blockComponentRegistry.registerCustomComponent("tfc:fruit_tree_sapling",{onTick:a=>fruitTreeSaplingTick(a.block,a.params??{}),onPlayerInteract:a=>fruitTreeSaplingInteract(a.player,a.block,a.params??{}),onBreak:a=>fruitTreeSaplingBreak(a.block)});
event.blockComponentRegistry.registerCustomComponent("tfc:fruit_tree_branch",{onTick:a=>fruitTreeBranchTick(a.block),onBreak:a=>fruitTreeBranchBreak(a.block)});
event.blockComponentRegistry.registerCustomComponent("tfc:station_ui",{onPlayerInteract:a=>{if(a.player){void station(a.player,a.block.typeId.split(":")[1],a.block);}}});
event.blockComponentRegistry.registerCustomComponent("tfc:composter_tick",{onTick:a=>composterTick(a.block)});
event.blockComponentRegistry.registerCustomComponent("tfc:barrel_interaction",{onPlayerInteract:a=>{if(a.player)void barrelInteract(a.player,a.block);},onBreak:a=>dropBarrelContents(a.block)});
event.blockComponentRegistry.registerCustomComponent("tfc:barrel_tick",{onTick:a=>barrelTick(a.block)});
event.blockComponentRegistry.registerCustomComponent("tfc:large_vessel_interaction",{onPlayerInteract:a=>{if(a.player)void largeVesselInteract(a.player,a.block);},onBreak:a=>dropLargeVesselContents(a.block)});event.blockComponentRegistry.registerCustomComponent("tfc:heated_station_tick",{onTick:a=>fireTick(a.block)});
event.blockComponentRegistry.registerCustomComponent("tfc:farmland_interaction",{onPlayerInteract:a=>void farmlandInteract(a.player,a.block),onTick:a=>runSampledAgricultureTick("soil-hydration-tick",()=>soilTick(a.block))});
event.blockComponentRegistry.registerCustomComponent("tfc:nest_box_interaction",{onPlayerInteract:a=>{if(a.player)void nestBoxInteract(a.player,a.block);},onTick:a=>nestBoxTick(a.block)});
event.blockComponentRegistry.registerCustomComponent("tfc:crop_growth",{onTick:a=>runSampledAgricultureTick("crop-growth-tick",()=>cropTick(a.block)),onPlayerInteract:a=>{void cropInteract(a.player,a.block);}});
system.runInterval(()=>{try{tickNearbyFaunaEcology();}catch(error){console.warn("[TFC-Bedrook] nearby fauna ecology scheduler failed:",error);}},100);
system.runInterval(()=>{const seen=new Set();for(const player of world.getAllPlayers()){
 let entities=[];
 try{entities=player.dimension.getEntities({location:player.location,maxDistance:96,families:["animal"]});}
 catch(error){console.warn("[TFC-Bedrook] nearby animal state query skipped:",error);}
 try{entities.push(...player.dimension.getEntities({location:player.location,maxDistance:96,families:["fish"]}));}
 catch(error){console.warn("[TFC-Bedrook] nearby fish state query skipped:",error);}
 for(const type of ["minecraft:dolphin","minecraft:turtle","minecraft:frog","minecraft:squid"]){
  try{entities.push(...player.dimension.getEntities({location:player.location,maxDistance:96,type}));}
  catch(error){console.warn("[TFC-Bedrook] nearby aquatic fauna state query skipped:",type,error);}
 }
 for(const entity of entities){
  const key=entity.id??entity;if(seen.has(key))continue;seen.add(key);
  const profile=ANIMAL_PROFILES[entity.typeId];if(!profile)continue;
  try{animalTick(entity);}catch(error){console.warn("[TFC-Bedrook] individual fauna tick failed:",entity.typeId,error);}
 }
}},1200);
system.runInterval(()=>{for(const player of world.getAllPlayers()){try{tickFoodFreshness(player,system.currentTick);}catch(error){console.warn("[TFC-Bedrook] food freshness tick failed:",error);}}},1200);
system.runInterval(()=>{try{tickTrackedFoodContainers(system.currentTick);}catch(error){console.warn("[TFC-Bedrook] tracked food container tick failed:",error);}},1200);
system.runInterval(()=>{for(const player of world.getAllPlayers()){try{tickMetalHeat(player,system.currentTick);}catch(error){console.warn("[TFC-Bedrook] metal heat tick failed:",error);}}},20);
system.runInterval(()=>{for(const player of world.getAllPlayers()){try{recordInventoryAdvancements(player);recordBiomeAdvancements(player);}catch(error){console.warn("[TFC-Bedrook] advancement scan failed:",player.id,error);}}},100);
});
world.afterEvents.itemUse.subscribe(event=>{
 const player=event.source,stack=event.itemStack;
 if(player?.typeId==="minecraft:player"&&stack?.typeId==="minecraft:clay_ball")recordAchievement(player,"story.find_clay");
 if(player?.typeId==="minecraft:player"&&player.isSneaking&&stack?.typeId==="minecraft:clay_ball")void shapePottery(player);
});
function sampleAnimalEnvironment(entity,profile=null){
 const location=entity.location,dimension=entity.dimension;
 const blockLocation={x:Math.floor(location.x),y:Math.floor(location.y),z:Math.floor(location.z)};
 let biomeId="minecraft:plains",brightness=null,currentBlock=null,groundBlock=null;
 try{biomeId=dimension.getBiome(blockLocation).id;}catch{}
 try{currentBlock=dimension.getBlock(blockLocation);brightness=currentBlock?.getLightLevel()??null;}catch{}
 try{groundBlock=dimension.getBlock({x:blockLocation.x,y:blockLocation.y-1,z:blockLocation.z});}catch{}
 const currentId=currentBlock?.typeId??"";
 const aquaticColumn=profile?.placement==="in_water"?sampleLocalWaterColumn(position=>dimension.getBlock(position),blockLocation):{inWater:false,depth:0,surfaceY:null,bottomY:null,sampled:0,complete:true};
 // Aquatic placement uses only observed water. An unavailable block read is unknown, not dry.
 const inWater=profile?.placement==="in_water"?(aquaticColumn.inWater?true:aquaticColumn.complete?false:null):isWaterBlock(currentBlock);
 const validSpawnGround=!!groundBlock&&!groundBlock.isAir&&!groundBlock.isLiquid;
 const onGround=validSpawnGround&&!inWater;
 const terrain=/mountain|windswept|peaks|highlands/.test(biomeId)?"highlands":/plains|savanna/.test(biomeId)?"plains":/forest|taiga|jungle/.test(biomeId)?"forest":"other";
 // Biome-name salinity is only a coarse hint; it is not a measured fluid property.
 const waterTypeHint=/ocean|beach/.test(biomeId)?"saltwater":/river|swamp|lake/.test(biomeId)?"freshwater":"unknown";
 // The column sample is bounded and reports only contiguous liquid blocks actually observed.
 // Do not synthesize groundwater, rainfall, or forest density from biome names.
 return {y:blockLocation.y,seaLevel:63,month:tfcMonthFromDay(world.getDay()),onGround,inWater,validSpawnGround,aquaticColumnDepth:aquaticColumn.depth,aquaticSurfaceY:aquaticColumn.surfaceY,aquaticBottomY:aquaticColumn.bottomY,temperatureC:currentTemperatureC(blockLocation.y,biomeId,blockLocation.z),belowSeaLevel:Math.max(0,63-blockLocation.y),brightness,terrain,waterTypeHint,biomeId};
}
function validateNaturalFaunaSpawn(event){
 if(event?.cause!=="Spawned")return;
 const entity=event.entity,profile=ANIMAL_PROFILES[entity?.typeId];
 if(!profile)return;
 const official=OFFICIAL_FAUNA_HABITATS_1_21[profile.speciesId];
 if(!official)return;
 system.run(()=>{
  try{
   if(!entity.isValid())return;
   const environment=sampleAnimalEnvironment(entity,official);
   const result=evaluateOfficialFaunaHabitat(official,environment);
   const placementFailure=(official.placement==="in_water"&&environment.inWater===false)||(official.placement==="on_ground"&&environment.onGround!==true);
   // A measured hard failure is conclusive even when a separate measurement is unavailable.
   if(placementFailure||result.failures.length){entity.remove();return;}
   // The source chance roll is independent of unavailable habitat measurements.
   // Apply it even when validation must defer groundwater/rainfall/forest checks.
   if(official.chance>1&&Math.random()>=1/official.chance){entity.remove();return;}
   if(result.missing.length){console.warn("[TFC-Bedrook] official 1.21 fauna spawn validation deferred; missing source measurements:",profile.speciesId,result.missing);return;}
  }catch(error){console.warn("[TFC-Bedrook] official 1.21 fauna spawn validation skipped:",profile.speciesId,error);}
 });
}
world.afterEvents.entitySpawn.subscribe(validateNaturalFaunaSpawn);
world.beforeEvents.playerInteractWithEntity.subscribe(event=>{
 const target=event.target,profile=ANIMAL_PROFILES[target?.typeId],player=event.player,held=event.itemStack;
 if(!profile)return;
 if(profile.wooly&&held?.typeId==="minecraft:shears"){
  event.cancel=true;const slot=player.selectedSlotIndex;
  system.run(()=>{if(player.selectedSlotIndex===slot)shearAnimal(player,target);});return;
 }
 if(profile.feedItems.includes(held?.typeId)){
  event.cancel=true;const slot=player.selectedSlotIndex;
  system.run(()=>{if(player.selectedSlotIndex===slot)void animalInteract(player,target);});
 }
});
world.afterEvents.playerInteractWithEntity.subscribe(event=>{if(ANIMAL_PROFILES[event.target?.typeId])animalInteract(event.player,event.target);});




world.afterEvents.playerInteractWithBlock.subscribe(event=>{
 if(!event.isFirstEvent)return;
 trackFoodContainer(event.block);
 const held=event.beforeItemStack??event.itemStack;
 const sealKey=posKey(event.block,"container_sealed");
 if(readWorldState(sealKey,false)===true&&held?.typeId!=="tfc:clay_seal"){const container=getBlockInventoryContainer(event.block);tickFoodContainerFreshness(container,event.block.dimension,event.block.location,system.currentTick,{sealed:true});writeWorldState(sealKey,false);event.player?.sendMessage("§e容器を開いたため封印が解除されました。");}
 if(!held?.typeId?.endsWith("_hoe"))return;
 const block=event.block;
 if(!["minecraft:dirt","minecraft:grass_block","minecraft:coarse_dirt","minecraft:rooted_dirt","minecraft:farmland"].includes(block.typeId))return;
 if(!recoverPendingCropJournalAboveSoil(block)){event.player.sendMessage("§e作物データの復旧中です。少し待ってからもう一度操作してください。");return;}
 try{const originalBlockType=block.typeId;const originalSoilType=inferSoilTypeFromBlockId(originalBlockType);const biomeId=block.dimension.getBiome(block.location).id;const fertilityClass=inferSoilFertilityClassFromBiomeId(biomeId);const rainfallMultiplier=inferBiomeRainfallMultiplierFromBiomeId(biomeId);const soil=createSoilState({...readSoil(block),soilType:originalSoilType,fertilityClass,rainfallMultiplier});block.setType("tfc:farmland");if(!writeWorldState(soilKey(block),soil)){try{block.setType(originalBlockType);}catch(rollbackError){console.warn("[TFC-Bedrook] farmland block rollback failed:",rollbackError);}event.player.sendMessage("§c土壌データを保存できなかったため、耕作土への変換を取り消しました。");return;}event.player.sendMessage("§a耕作土を作りました。土質: "+({loam:"壌土",silt:"シルト",clay:"粘土質"}[soil.soilType]??soil.soilType)+"。種を持って操作すると植えられます。");}catch(error){console.warn("[TFC-Bedrook] farmland conversion failed:",error);}
});world.afterEvents.playerSpawn.subscribe(event=>{if(event.player)recoverPlayerStationJobs(event.player);});
}
