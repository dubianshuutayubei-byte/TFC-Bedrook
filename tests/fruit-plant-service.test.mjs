import test from "node:test";
import assert from "node:assert/strict";
import { FRUIT_PLANT_PROFILES } from "../packs/behavior_pack/scripts/core/fruit-plant-profiles.mjs";
import { FRUIT_PLANT_CLIMATE_PROFILES } from "../packs/behavior_pack/scripts/core/fruit-plant-climate-profiles.mjs";
import { createFruitPlantState, advanceFruitPlantState, harvestFruitPlant, validateFruitPlantState, createFruitTreeSaplingState, advanceFruitTreeSaplingState, validateFruitTreeSaplingState } from "../packs/behavior_pack/scripts/core/fruit-plant-service.mjs";

test("all twenty fruit plants initialize to their exact lifecycle in every TFC month",()=>{
 for(const [plantId,profile] of Object.entries(FRUIT_PLANT_PROFILES)){
  for(let month=0;month<12;month++){
   const state=createFruitPlantState(plantId,{day:month*8,fruitCount:5});
   assert.equal(state.lifecycle,profile.lifecycle[month],plantId+" month "+month);
   assert.equal(state.fruitCount,profile.lifecycle[month]==="fruiting"?5:0,plantId+" fruit count month "+month);
   assert.equal(validateFruitPlantState(state),true,plantId+" month "+month+" state");
  }
 }
});

test("fruit plant lifecycle and harvest state remain valid across the 96-day year boundary",()=>{
 for(const plantId of Object.keys(FRUIT_PLANT_PROFILES)){
  const beforeYearEnd=createFruitPlantState(plantId,{day:95,fruitCount:4});
  const nextYear=advanceFruitPlantState(beforeYearEnd,96);
  assert.equal(nextYear.ok,true,plantId+" year rollover");
  assert.equal(nextYear.state.lastProcessedDay,96,plantId+" day persistence");
  assert.equal(validateFruitPlantState(nextYear.state),true,plantId+" rollover state");
  if(nextYear.state.lifecycle==="dormant")assert.equal(nextYear.state.fruitCount,0,plantId+" dormant fruit cleanup");
 }
});

test("fruit plant state initializes against the 96-day TFC calendar", () => {
  const state = createFruitPlantState("cherry", { day: 40 });
  assert.equal(state.lifecycle, "fruiting");
  assert.equal(state.lastProcessedDay, 40);
  assert.equal(validateFruitPlantState(state), true);
});

test("seasonal transitions are deterministic and dormant plants clear fruit", () => {
  const initial = createFruitPlantState("cherry", { day: 40, fruitCount: 2 });
  const dormant = advanceFruitPlantState(initial, 48);
  assert.equal(dormant.ok, true);
  assert.equal(dormant.state.lifecycle, "dormant");
  assert.equal(dormant.state.fruitCount, 0);
});

test("harvest requires the fruiting season and available fruit", () => {
  const cherryFruitingMonth = FRUIT_PLANT_PROFILES.cherry.lifecycle.indexOf("fruiting");
  assert.ok(cherryFruitingMonth >= 0, "cherry profile has a fruiting month");
  const ripe = createFruitPlantState("cherry", { day: cherryFruitingMonth * 8, fruitCount: 3 });
  const harvested = harvestFruitPlant(ripe, 40, 2);
  assert.equal(harvested.ok, true);
  assert.equal(harvested.harvested, 2);
  assert.equal(harvested.state.fruitCount, 0);
  assert.equal(harvested.state.lifecycle, "healthy");
  assert.equal(harvestFruitPlant(ripe, 48).reason, "not_ripe");
});

test("invalid time, reversed time, and invalid plants fail closed", () => {
  const state = createFruitPlantState("banana", { day: 20 });
  assert.equal(advanceFruitPlantState(state, 19).reason, "time_reversed");
  assert.equal(advanceFruitPlantState(state, NaN).reason, "invalid_day");
  assert.equal(createFruitPlantState("not_a_tfc_plant"), null);
});

test("harvest cooldown prevents immediate re-fruiting during the same fruiting season", () => {
  const ripe = createFruitPlantState("cherry", { day: 40, fruitCount: 3 });
  const picked = harvestFruitPlant(ripe, 40, 3);
  assert.equal(picked.ok, true);
  assert.equal(picked.state.lifecycle, "healthy");
  assert.equal(picked.state.fruitCount, 0);
  const afterOneDay = advanceFruitPlantState(picked.state, 41);
  assert.equal(afterOneDay.state.lifecycle, "healthy");
  assert.equal(afterOneDay.state.fruitCount, 0);
  const afterSevenDays = advanceFruitPlantState(picked.state, 47);
  assert.equal(afterSevenDays.state.lifecycle, "healthy");
  assert.equal(afterSevenDays.state.fruitCount, 0);
  const nextSeason = advanceFruitPlantState(picked.state, 136);
  assert.equal(nextSeason.state.lifecycle, "fruiting");
  assert.equal(nextSeason.state.fruitCount, 1);
});

test("unsuitable climate forces dormancy and clears developing fruit", () => {
  const ripe = createFruitPlantState("cherry", { day: 40, fruitCount: 4 });
  const dormant = advanceFruitPlantState(ripe, 41, { climateSuitable: false });
  assert.equal(dormant.ok, true);
  assert.equal(dormant.state.lifecycle, "dormant");
  assert.equal(dormant.state.fruitCount, 0);
});

test("elapsed calendar days respect harvest cooldown and do not advance twice on one day", () => {
  const picked = harvestFruitPlant(createFruitPlantState("cherry", { day: 40, fruitCount: 2 }), 40, 2);
  const sameDay = advanceFruitPlantState(picked.state, 40);
  assert.equal(sameDay.state.lifecycle, "healthy");
  assert.equal(sameDay.state.lastProcessedDay, 40);
  const afterTwoDays = advanceFruitPlantState(picked.state, 42);
  assert.equal(afterTwoDays.state.lifecycle, "healthy");
  assert.equal(afterTwoDays.state.fruitCount, 0);
  assert.equal(afterTwoDays.state.lastProcessedDay, 42);
});

test("fruit tree saplings accumulate growth only in active seasonal months", () => {
  const sapling = createFruitTreeSaplingState("cherry", { plantedDay: 0 });
  assert.equal(validateFruitTreeSaplingState(sapling), true);
  const afterEightDays = advanceFruitTreeSaplingState(sapling, 8);
  assert.equal(afterEightDays.state.accumulatedGrowthDays, 8);
  assert.equal(afterEightDays.state.status, "mature");
});

test("fruit tree saplings pause in dormancy and die when climate is unsuitable at maturity check", () => {
  const sapling = createFruitTreeSaplingState("cherry", { plantedDay: 48 });
  const winter = advanceFruitTreeSaplingState(sapling, 87, { climateSuitable: false });
  assert.equal(winter.state.accumulatedGrowthDays, 0);
  assert.equal(winter.state.status, "growing");
  const growing = advanceFruitTreeSaplingState(winter.state, 94, { climateSuitable: false });
  assert.equal(growing.state.accumulatedGrowthDays, 7);
  assert.equal(growing.state.status, "growing");
  const failedClimate = advanceFruitTreeSaplingState(growing.state, 95, { climateSuitable: false });
  assert.equal(failedClimate.state.accumulatedGrowthDays, 8);
  assert.equal(failedClimate.state.status, "dead");
});

test("fruit tree sapling state rejects non-tree plants and invalid time", () => {
  assert.equal(createFruitTreeSaplingState("blueberry"), null);
  const sapling = createFruitTreeSaplingState("orange", { plantedDay: 0 });
  assert.equal(advanceFruitTreeSaplingState(sapling, NaN).reason, "invalid_day");
});

test("fruit tree sapling advancement rejects corrupted persisted counters without normalizing them", () => {
  const valid = createFruitTreeSaplingState("cherry", { plantedDay: 12 });
  const invalidStates = [
    { ...valid, accumulatedGrowthDays: NaN },
    { ...valid, accumulatedGrowthDays: valid.growthDays },
    { ...valid, lastProcessedDay: valid.plantedDay - 1 },
    { ...valid, status: "mature" },
    { ...valid, growthDays: valid.growthDays + 1 }
  ];
  for (const invalid of invalidStates) {
    const result = advanceFruitTreeSaplingState(invalid, 20);
    assert.equal(result.ok, false);
    assert.equal(result.reason, "invalid_state");
    assert.equal(result.state, invalid);
  }
});

test("all eight official fruit-tree sapling profiles preserve their growth requirements",()=>{
 const trees=Object.entries(FRUIT_PLANT_PROFILES).filter(([,profile])=>profile.kind==="fruit_tree");
 assert.equal(trees.length,8);
 for(const [treeId,profile] of trees){
  let state=createFruitTreeSaplingState(treeId,{plantedDay:0});
  assert.equal(state.growthDays,profile.growthDays,treeId+" configured growth duration");
  assert.equal(validateFruitTreeSaplingState(state),true,treeId+" initial sapling");
  let day=0;
  while(state.status==="growing"&&day<192){
   day++;
   const advanced=advanceFruitTreeSaplingState(state,day);
   assert.equal(advanced.ok,true,treeId+" growth update");
   state=advanced.state;
  }
  assert.equal(state.status,"mature",treeId+" matures after configured active growth");
  assert.equal(state.accumulatedGrowthDays,profile.growthDays,treeId+" accumulated active days");
  assert.equal(validateFruitTreeSaplingState(state),true,treeId+" mature state");
  let unsuitable=createFruitTreeSaplingState(treeId,{plantedDay:0});
  for(day=1;day<=192&&unsuitable.status==="growing";day++){
   const suitableUntilLastActiveDay=unsuitable.accumulatedGrowthDays<profile.growthDays-1;
   unsuitable=advanceFruitTreeSaplingState(unsuitable,day,{climateSuitable:suitableUntilLastActiveDay}).state;
  }
  assert.equal(unsuitable.status,"dead",treeId+" unsuitable maturity climate");
 }
});
test("fruit-tree sapling growth pauses through dormant months for every tree species",()=>{
 for(const [treeId,profile] of Object.entries(FRUIT_PLANT_PROFILES).filter(([,entry])=>entry.kind==="fruit_tree")){
  const dormantMonth=profile.lifecycle.findIndex((stage,index)=>stage==="dormant"&&index<11);
  assert.notEqual(dormantMonth,-1,treeId+" has a dormant month");
  const startDay=dormantMonth*8;
  const sapling=createFruitTreeSaplingState(treeId,{plantedDay:startDay});
  const winter=advanceFruitTreeSaplingState(sapling,startDay+7);
  assert.equal(winter.state.accumulatedGrowthDays,0,treeId+" dormant pause");
  assert.equal(winter.state.status,"growing",treeId+" remains viable while dormant");
  assert.equal(validateFruitTreeSaplingState(winter.state),true,treeId+" paused state");
 }
});


test("all eight fruit-tree species bear and can be harvested in their configured fruiting months",()=>{
 for(const [treeId,profile] of Object.entries(FRUIT_PLANT_PROFILES).filter(([,entry])=>entry.kind==="fruit_tree")){
  const fruitingMonth=profile.lifecycle.findIndex(stage=>stage==="fruiting");
  assert.notEqual(fruitingMonth,-1,treeId+" fruiting month exists");
  const ripe=createFruitPlantState(treeId,{day:fruitingMonth*8,fruitCount:1});
  assert.equal(ripe.lifecycle,"fruiting",treeId+" seasonal fruiting");
  const picked=harvestFruitPlant(ripe,fruitingMonth*8,1);
  assert.equal(picked.ok,true,treeId+" harvest succeeds");
  assert.equal(picked.harvested,1,treeId+" one fruit harvested");
  assert.equal(picked.state.lifecycle,"healthy",treeId+" returns to healthy after harvest");
  assert.equal(picked.state.fruitCount,0,treeId+" fruit removed");
  assert.equal(validateFruitPlantState(picked.state),true,treeId+" post-harvest state");
 }
});

test("fruit tree sapling validator rejects impossible growth counters and lifecycle combinations", () => {
  const sapling = createFruitTreeSaplingState("cherry", { plantedDay: 12 });
  assert.equal(validateFruitTreeSaplingState(sapling), true);
  assert.equal(validateFruitTreeSaplingState({ ...sapling, accumulatedGrowthDays: sapling.growthDays }), false);
  assert.equal(validateFruitTreeSaplingState({ ...sapling, accumulatedGrowthDays: -1 }), false);
  assert.equal(validateFruitTreeSaplingState({ ...sapling, lastProcessedDay: 11 }), false);
  assert.equal(validateFruitTreeSaplingState({ ...sapling, status: "mature", accumulatedGrowthDays: sapling.growthDays - 1 }), false);
  assert.equal(validateFruitTreeSaplingState({ ...sapling, status: "dead", accumulatedGrowthDays: sapling.growthDays }), true);
});

test("fruit tree sapling growth stops exactly at maturity and does not accumulate past its limit", () => {
  for (const [treeId, profile] of Object.entries(FRUIT_PLANT_PROFILES).filter(([, value]) => value.kind === "fruit_tree")) {
    let state = createFruitTreeSaplingState(treeId, { plantedDay: 0 });
    let day = 0;
    while (state.status === "growing" && day < 192) {
      day++;
      state = advanceFruitTreeSaplingState(state, day).state;
    }
    assert.equal(state.status, "mature", treeId + " maturity");
    assert.equal(state.accumulatedGrowthDays, profile.growthDays, treeId + " capped growth");
    assert.equal(validateFruitTreeSaplingState(state), true, treeId + " valid mature state");
    const later = advanceFruitTreeSaplingState(state, day + 1);
    assert.equal(later.state.accumulatedGrowthDays, profile.growthDays, treeId + " no post-maturity growth");
  }
});

test("fruit plant validator rejects fruit counts inconsistent with seasonal lifecycle", () => {
  const ripe = createFruitPlantState("cherry", { day: 40, fruitCount: 3 });
  const healthy = createFruitPlantState("cherry", { day: 0, fruitCount: 3 });
  assert.equal(validateFruitPlantState(ripe), true);
  assert.equal(validateFruitPlantState(healthy), true);
  assert.equal(validateFruitPlantState({ ...ripe, fruitCount: 0 }), false);
  assert.equal(validateFruitPlantState({ ...healthy, fruitCount: 1 }), false);
  assert.equal(validateFruitPlantState({ ...ripe, fruitCount: 65 }), false);
});

test("fruit plant climate and lifecycle profiles cover the exact same species", async () => {
  const { FRUIT_PLANT_CLIMATE_PROFILES } = await import("../packs/behavior_pack/scripts/core/fruit-plant-climate-profiles.mjs");
  assert.deepEqual(
    Object.keys(FRUIT_PLANT_CLIMATE_PROFILES).sort(),
    Object.keys(FRUIT_PLANT_PROFILES).sort()
  );
  for (const [plantId, profile] of Object.entries(FRUIT_PLANT_PROFILES)) {
    assert.equal(profile.lifecycle.length, 12, plantId + " twelve-month lifecycle");
    assert.ok(FRUIT_PLANT_CLIMATE_PROFILES[plantId], plantId + " climate profile");
  }
});

test("unsuitable habitat immediately suppresses fruiting even without a calendar day change", () => {
  const ripe = createFruitPlantState("blueberry", { day: 64, fruitCount: 4 });
  assert.equal(ripe.lifecycle, "fruiting");
  const suppressed = advanceFruitPlantState(ripe, 64, { climateSuitable: false });
  assert.equal(suppressed.ok, true);
  assert.equal(suppressed.changed, true);
  assert.equal(suppressed.state.lifecycle, "dormant");
  assert.equal(suppressed.state.fruitCount, 0);
  assert.equal(validateFruitPlantState(suppressed.state), true);
});

test("harvested fruit plants require a regrowth interval before becoming harvestable again", () => {
  const day = 64;
  const ripe = createFruitPlantState("blueberry", { day, fruitCount: 4 });
  const harvested = harvestFruitPlant(ripe, day, 1);
  assert.equal(harvested.ok, true);
  assert.equal(harvested.state.lifecycle, "healthy");
  assert.equal(harvested.state.fruitCount, 0);
  assert.equal(harvested.state.lastHarvestDay, day);
  const sameDay = advanceFruitPlantState(harvested.state, day);
  assert.equal(sameDay.state.fruitCount, 0);
  const afterSevenDays = advanceFruitPlantState(harvested.state, day + 7);
  assert.equal(afterSevenDays.state.fruitCount, 0);
  assert.notEqual(afterSevenDays.state.lifecycle, "fruiting");
  const afterNextYear = advanceFruitPlantState(harvested.state, day + 96);
  assert.equal(afterNextYear.state.lifecycle, "fruiting");
  assert.equal(afterNextYear.state.fruitCount, 1);
});

test("a harvested plant cannot be harvested repeatedly in the same fruiting season", () => {
  const day = 64;
  const ripe = createFruitPlantState("blueberry", { day, fruitCount: 4 });
  const first = harvestFruitPlant(ripe, day, 1);
  assert.equal(first.ok, true);
  const second = harvestFruitPlant(first.state, day, 1);
  assert.equal(second.ok, false);
  assert.equal(second.reason, "not_ripe");
  assert.equal(second.state.fruitCount, 0);
});


test("banana plant fruiting produces and harvests a three-fruit bunch equivalent", () => {
  const profile = FRUIT_PLANT_PROFILES.banana;
  assert.equal(profile.kind, "banana_plant");
  assert.equal(profile.harvestYield, 3);
  const fruitingMonth = profile.lifecycle.indexOf("fruiting");
  assert.notEqual(fruitingMonth, -1);
  const day = fruitingMonth * 8;
  const ripe = createFruitPlantState("banana", { day });
  assert.equal(ripe.lifecycle, "fruiting");
  assert.equal(ripe.fruitCount, 3);
  const harvested = harvestFruitPlant(ripe, day, profile.harvestYield);
  assert.equal(harvested.ok, true);
  assert.equal(harvested.harvested, 3);
  assert.equal(harvested.state.fruitCount, 0);
  assert.equal(harvested.state.lifecycle, "healthy");
  assert.equal(validateFruitPlantState(harvested.state), true);
});


test("legacy banana fruiting saves are normalized to the configured bunch yield", () => {
  const fruitingMonth = FRUIT_PLANT_PROFILES.banana.lifecycle.indexOf("fruiting");
  const day = fruitingMonth * 8;
  const legacy = {
    version: 2,
    plantId: "banana",
    lifecycle: "fruiting",
    fruitCount: 1,
    lastProcessedDay: day,
    lastHarvestDay: -1
  };
  const migrated = advanceFruitPlantState(legacy, day);
  assert.equal(migrated.ok, true);
  assert.equal(migrated.state.fruitCount, 3);
  const harvested = harvestFruitPlant(migrated.state, day, 3);
  assert.equal(harvested.ok, true);
  assert.equal(harvested.harvested, 3);
});


test("fruit plant states remain valid on every simulated day across two full TFC years",()=>{
 for(const plantId of Object.keys(FRUIT_PLANT_PROFILES)){
  let state=createFruitPlantState(plantId,{day:0});
  assert.equal(validateFruitPlantState(state),true,plantId+" initial");
  for(let day=1;day<=192;day++){
   const advanced=advanceFruitPlantState(state,day);
   assert.equal(advanced.ok,true,plantId+" day "+day+" update");
   state=advanced.state;
   assert.equal(validateFruitPlantState(state),true,plantId+" day "+day+" valid lifecycle/count pairing");
   assert.equal(state.lifecycle==="fruiting",state.fruitCount>0,plantId+" day "+day+" fruit only while ripe");
  }
 }
});

test("non-fruiting lifecycle states never receive fruit counts, including banana bunch yield",()=>{
 for(const plantId of Object.keys(FRUIT_PLANT_PROFILES)){
  for(let month=0;month<12;month++){
   const day=month*8;
   const state=createFruitPlantState(plantId,{day});
   if(state.lifecycle!=="fruiting")assert.equal(state.fruitCount,0,plantId+" month "+month);
  }
 }
});


test("fruit plant service rejects corrupted state and future harvest timestamps before mutation",()=>{
 const valid=createFruitPlantState("cherry",{day:40,fruitCount:2});
 const futureHarvest={...valid,lastHarvestDay:41};
 const invalidLifecycle={...valid,lifecycle:"unknown"};
 const invalidFruitCount={...valid,fruitCount:0};
 for(const invalid of [futureHarvest,invalidLifecycle,invalidFruitCount]){
  const result=advanceFruitPlantState(invalid,40);
  assert.equal(result.ok,false);
  assert.equal(result.reason,"invalid_state");
  assert.equal(result.state,invalid);
 }
 assert.equal(validateFruitPlantState(futureHarvest),false);
});

test("legacy fruit plant saves without lastHarvestDay remain migratable",()=>{
 const current=createFruitPlantState("cherry",{day:40,fruitCount:2});
 const legacy={...current,version:1};
 delete legacy.lastHarvestDay;
 assert.equal(validateFruitPlantState(legacy),true);
 const migrated=advanceFruitPlantState(legacy,41);
 assert.equal(migrated.ok,true);
 assert.equal(migrated.state.version,3);
 assert.equal(validateFruitPlantState(migrated.state),true);
});


test("fruit plant JSON data and runtime profiles remain exactly synchronized",async()=>{
 const {readFile}=await import("node:fs/promises");
 const data=JSON.parse(await readFile(new URL("../packs/behavior_pack/data/fruit-plants.json",import.meta.url),"utf8"));
 assert.deepEqual(data,FRUIT_PLANT_PROFILES);
 assert.equal(Object.keys(data).length,20);
 const trees=Object.entries(data).filter(([,profile])=>profile.kind==="fruit_tree");
 assert.equal(trees.length,8);
 for(const [treeId,profile] of trees){
  assert.match(profile.product,/^tfc:food\//,treeId+" fruit product namespace");
  assert.ok(Number.isInteger(profile.growthDays)&&profile.growthDays>0,treeId+" sapling growth duration");
 }
});


test("every fruit plant species has a valid climate profile and no orphan climate entries",()=>{
 const plantIds=Object.keys(FRUIT_PLANT_PROFILES).sort();
 const climateIds=Object.keys(FRUIT_PLANT_CLIMATE_PROFILES).sort();
 assert.deepEqual(climateIds,plantIds);
 for(const [plantId,profile] of Object.entries(FRUIT_PLANT_CLIMATE_PROFILES)){
  assert.ok(Number.isFinite(profile.minTemperatureC),plantId+" minimum temperature");
  assert.ok(Number.isFinite(profile.maxTemperatureC),plantId+" maximum temperature");
  assert.ok(profile.minTemperatureC<=profile.maxTemperatureC,plantId+" temperature interval");
  assert.ok(Number.isFinite(profile.minHydration)&&profile.minHydration>=0&&profile.minHydration<=100,plantId+" minimum hydration");
  if(profile.maxHydration!==undefined)assert.ok(Number.isFinite(profile.maxHydration)&&profile.maxHydration>=profile.minHydration&&profile.maxHydration<=100,plantId+" maximum hydration");
 }
});


test("all fruit plant products and placed blocks have matching Bedrock registrations",async()=>{
 const {readFile}=await import("node:fs/promises");
 const root=new URL("../packs/behavior_pack/",import.meta.url);
 const readJson=async relative=>JSON.parse(await readFile(new URL(relative,root),"utf8"));
 for(const [plantId,profile] of Object.entries(FRUIT_PLANT_PROFILES)){
  const productPath=profile.product.replace(/^tfc:food\//,"");
  const product=await readJson("items/"+productPath+".json");
  assert.equal(product["minecraft:item"]?.description?.identifier,profile.product,plantId+" product item identifier");
  if(profile.kind==="fruit_tree"){
   const saplingId="tfc:plant/"+plantId+"_sapling";
   const saplingItem=await readJson("items/plant/"+plantId+"_sapling.json");
   const saplingBlock=await readJson("blocks/plant_"+plantId+"_sapling.json");
   const leavesBlock=await readJson("blocks/plant_"+plantId+"_leaves.json");
   assert.equal(saplingItem["minecraft:item"]?.description?.identifier,saplingId,plantId+" sapling item");
   assert.equal(saplingItem["minecraft:item"]?.components?.["minecraft:block_placer"]?.block,saplingId,plantId+" sapling placer");
   assert.equal(saplingBlock["minecraft:block"]?.description?.identifier,saplingId,plantId+" sapling block");
   assert.equal(saplingBlock["minecraft:block"]?.components?.["tfc:fruit_tree_sapling"]?.treeId,plantId,plantId+" sapling runtime component");
   assert.equal(leavesBlock["minecraft:block"]?.description?.identifier,"tfc:plant/"+plantId+"_leaves",plantId+" leaves block");
   assert.equal(leavesBlock["minecraft:block"]?.components?.["tfc:fruit_plant"]?.plantId,plantId,plantId+" leaves runtime component");
  }else{
   const blockSuffix=profile.kind==="banana_plant"?"banana_plant":plantId+"_bush";
   const block=await readJson("blocks/plant_"+blockSuffix+".json");
   assert.equal(block["minecraft:block"]?.components?.["tfc:fruit_plant"]?.plantId,plantId,plantId+" plant runtime component");
  }
 }
});

test("fruit plants do not retroactively grow through days when the last observed climate was unsuitable", () => {
  const initial = createFruitPlantState("cherry", { day: 32, climateSuitable: true });
  const cold = advanceFruitPlantState(initial, 33, { climateSuitable: false });
  assert.equal(cold.state.lifecycle, "dormant");
  assert.equal(cold.state.lastClimateSuitable, false);
  const warmedAfterGap = advanceFruitPlantState(cold.state, 40, { climateSuitable: true });
  assert.equal(warmedAfterGap.ok, true);
  assert.equal(warmedAfterGap.state.lifecycle, "healthy", "only the current day may use the newly suitable climate");
  assert.equal(warmedAfterGap.state.fruitCount, 0);
  assert.equal(warmedAfterGap.state.lastClimateSuitable, true);
});

test("fruit-tree maturity uses the climate recorded for the day the growth threshold was reached", () => {
  const sapling = createFruitTreeSaplingState("cherry", { plantedDay: 0, climateSuitable: true });
  const sevenDays = advanceFruitTreeSaplingState(sapling, 7, { climateSuitable: false });
  assert.equal(sevenDays.state.accumulatedGrowthDays, 7);
  assert.equal(sevenDays.state.status, "growing");
  assert.equal(sevenDays.state.lastClimateSuitable, false);
  const skippedPastThreshold = advanceFruitTreeSaplingState(sevenDays.state, 9, { climateSuitable: true });
  assert.equal(skippedPastThreshold.state.accumulatedGrowthDays, 8);
  assert.equal(skippedPastThreshold.state.status, "dead", "the threshold day was processed under the previously observed unsuitable climate");
});


test("new fruit plants initialize dormant when their observed climate is unsuitable", () => {
  for (const [plantId, profile] of Object.entries(FRUIT_PLANT_PROFILES)) {
    const fruitingMonth = profile.lifecycle.indexOf("fruiting");
    if (fruitingMonth < 0) continue;
    const day = fruitingMonth * 8;
    const state = createFruitPlantState(plantId, { day, fruitCount: 4, climateSuitable: false });
    assert.equal(state.lifecycle, "dormant", plantId + " unsuitable initial climate suppresses seasonal fruiting");
    assert.equal(state.fruitCount, 0, plantId + " no fruit is initialized in unsuitable climate");
    assert.equal(state.lastClimateSuitable, false, plantId + " climate observation persisted");
    assert.equal(validateFruitPlantState(state), true, plantId + " valid dormant initial state");
  }
});

test("fruit plant validator rejects fruiting states marked with unsuitable climate", () => {
  const ripe = createFruitPlantState("cherry", { day: 40, fruitCount: 3 });
  assert.equal(validateFruitPlantState({ ...ripe, lastClimateSuitable: false }), false);
});
