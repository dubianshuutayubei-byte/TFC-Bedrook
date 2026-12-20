import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const root = new URL("../", import.meta.url);
const runtime = readFileSync(new URL("packs/behavior_pack/scripts/gameplay-runtime.js", root), "utf8");
const plants = ["cranberry","blackberry","raspberry","blueberry","elderberry","snowberry","bunchberry","gooseberry","cloudberry","strawberry","wintergreen_berry"];

test("official stationary and spreading berry bushes have placeable Bedrock blocks", () => {
  for (const id of plants) {
    const blockId = "tfc:plant/" + id + "_bush";
    const blockPath = new URL("packs/behavior_pack/blocks/plant_" + id + "_bush.json", root);
    const itemPath = new URL("packs/behavior_pack/items/plant/" + id + "_bush.json", root);
    assert.equal(existsSync(blockPath), true, id + " block definition missing");
    assert.equal(existsSync(itemPath), true, id + " planting item missing");
    const block = JSON.parse(readFileSync(blockPath, "utf8"))["minecraft:block"];
    const item = JSON.parse(readFileSync(itemPath, "utf8"))["minecraft:item"];
    assert.equal(block.description.identifier, blockId);
    assert.equal(block.components["tfc:fruit_plant"].plantId, id);
    assert.equal(block.description.states["tfc:lifecycle"].includes("fruiting"), true);
    assert.equal(item.description.identifier, blockId, id + " planting item identifier");
    assert.equal(item.components["minecraft:block_placer"].block, blockId, id + " planting item block target");
    assert.equal(item.components["minecraft:block_placer"].block, blockId);
  }
});

test("berry bush runtime advances seasonal lifecycle and harvests canonical fruit foods", () => {
  assert.ok(runtime.includes('registerCustomComponent("tfc:fruit_plant"'));
  assert.ok(runtime.includes("function fruitPlantTick(block,params={})"));
  assert.ok(runtime.includes("function fruitPlantInteract(player,block,params={})"));
  assert.ok(runtime.includes("function fruitPlantClimate(block,plantId)"));
  assert.ok(runtime.includes("evaluateFruitPlantClimate(plantId,{temperatureC,hydration})"));
  assert.match(runtime,/calculateTfcTemperatureAtPosition\(\{averageSeaLevelTemperatureC:biomeClimate\.meanAnnualTempC,y:(?:block|climateBlock)\.location\.y,z:(?:block|climateBlock)\.location\.z,dayOfYear:world\.getDay\(\),fractionOfDay:0\.5,randomA:0\.5,randomB:0\.5\}\)/);
  assert.ok(runtime.includes("composterAverageRainfallMm(biomeId)/10"));
  assert.ok(runtime.includes("advanceFruitPlantState(state,world.getDay(),{climateSuitable:climate.suitable})"));
  assert.ok(runtime.includes("advanceFruitPlantState(state,world.getDay(),{climateSuitable:climate.suitable})"));
  assert.ok(runtime.includes("harvestFruitPlant(state,world.getDay(),harvestYield)"));
  assert.ok(runtime.includes("give(player,profile.product,harvestYield)"));
  assert.ok(runtime.includes("TFC_PLANTABLE_FRUIT_BUSH_BLOCKS.includes(brokenId)"));
  assert.ok(runtime.includes('spawnBreakDrop(player,brokenId,1,event.block.location)'));
  assert.ok(runtime.includes('import { FRUIT_PLANT_PROFILES } from "./core/fruit-plant-profiles.mjs"'));
});


const fruitTrees = ["cherry","green_apple","lemon","olive","orange","peach","plum","red_apple"];
test("all eight official fruit trees have placeable saplings and runtime lifecycle wiring", () => {
  for (const id of fruitTrees) {
    const blockId = "tfc:plant/" + id + "_sapling";
    const blockPath = new URL("packs/behavior_pack/blocks/plant_" + id + "_sapling.json", root);
    const itemPath = new URL("packs/behavior_pack/items/plant/" + id + "_sapling.json", root);
    assert.equal(existsSync(blockPath), true, id + " sapling block definition missing");
    assert.equal(existsSync(itemPath), true, id + " sapling item definition missing");
    const block = JSON.parse(readFileSync(blockPath, "utf8"))["minecraft:block"];
    const item = JSON.parse(readFileSync(itemPath, "utf8"))["minecraft:item"];
    assert.equal(block.description.identifier, blockId);
    assert.deepEqual(block.description.states["tfc:sapling_status"], ["growing","mature","dead"]);
    assert.equal(block.components["tfc:fruit_tree_sapling"].treeId, id);
    assert.equal(item.description.identifier, blockId);
    assert.equal(item.components["minecraft:block_placer"].block, blockId);
  }
  assert.ok(runtime.includes('registerCustomComponent("tfc:fruit_tree_sapling"'));
  assert.ok(runtime.includes("function fruitTreeSaplingBranchSupport(block)"));
  assert.ok(runtime.includes("function fruitTreeSaplingInteract(player,block,params={})"));
  assert.ok(runtime.includes("advanceFruitTreeSaplingState(state,world.getDay(),{climateSuitable:climate.suitable})"));
  assert.ok(runtime.includes('createFruitTreeSaplingState, advanceFruitTreeSaplingState, validateFruitTreeSaplingState } from "./core/fruit-plant-service.mjs"'));
});


test("fruit tree sapling runtime clears saved growth when the block is broken", () => {
  assert.ok(runtime.includes("function fruitTreeSaplingBreak(block)"));
  assert.ok(runtime.includes('writeWorldState(key,null);'));
  assert.ok(runtime.includes('onBreak:a=>fruitTreeSaplingBreak(a.block)'));
  assert.ok(runtime.includes('if(block.permutation.getState("tfc:sapling_status")===state.status)return true;'));
});


test("breaking a fruit tree sapling drops its planting item", () => {
  assert.ok(runtime.includes('block.dimension.spawnItem(new ItemStack(block.typeId,1)'));
  assert.ok(runtime.includes('onBreak:a=>fruitTreeSaplingBreak(a.block)'));
});

test("spreading berry bushes reproduce naturally without exceeding their species height cap", () => {
  assert.ok(runtime.includes("function trySpreadBerryBush(block,plantId,profile,state)"));
  assert.ok(runtime.includes('profile?.kind!=="spreading_berry_bush"'));
  assert.ok(runtime.includes("for(let y=1;y<profile.maxHeight;y++)"));
  assert.ok(runtime.includes("y:block.location.y-y"));
  assert.ok(runtime.includes("height<profile.maxHeight"));
  assert.ok(runtime.includes("if(height<profile.maxHeight)"));
  const spreadStart=runtime.indexOf("function trySpreadBerryBush(block,plantId,profile,state)");
  const spreadEnd=runtime.indexOf("\nfunction fruitPlantTick",spreadStart);
  const spreadSource=runtime.slice(spreadStart,spreadEnd);
  assert.match(spreadSource,/above\?\.isAir&&fruitPlantClimate\(above,plantId\)\.suitable/,"upward growth must obey the same local climate limits");
  assert.ok(runtime.includes("soilIds.includes(soil?.typeId)"));
  assert.ok(runtime.includes("Math.random()>=0.001"));
  assert.ok(runtime.includes('profile?.kind==="spreading_berry_bush"&&(state.lifecycle==="healthy"||state.lifecycle==="fruiting")'));
  for (const [id, height] of [["blackberry",4],["raspberry",3],["blueberry",2],["elderberry",3]]) {
    const profilePath = new URL("packs/behavior_pack/scripts/core/fruit-plant-profiles.mjs", root);
    const profileSource = readFileSync(profilePath, "utf8");
    assert.match(profileSource, new RegExp('"'+id+'"\\s*:\\s*\\{[\\s\\S]*?"kind": "spreading_berry_bush"[\\s\\S]*?"maxHeight": '+height));
  }
});

test("cranberry and banana have placeable plant blocks, lifecycle states and harvest runtime", () => {
  for (const [id, suffix] of [["cranberry","cranberry_bush"],["banana","banana_plant"]]) {
    const blockId = "tfc:plant/" + suffix;
    const blockPath = new URL("packs/behavior_pack/blocks/plant_" + suffix + ".json", root);
    const itemPath = new URL("packs/behavior_pack/items/plant/" + suffix + ".json", root);
    assert.equal(existsSync(blockPath), true, id + " block missing");
    assert.equal(existsSync(itemPath), true, id + " planting item missing");
    const block = JSON.parse(readFileSync(blockPath, "utf8"))["minecraft:block"];
    const item = JSON.parse(readFileSync(itemPath, "utf8"))["minecraft:item"];
    assert.equal(block.description.identifier, blockId);
    assert.equal(block.components["tfc:fruit_plant"].plantId, id);
    assert.equal(block.description.states["tfc:lifecycle"].includes("fruiting"), true);
    assert.equal(item.components["minecraft:block_placer"].block, blockId);
  }
  assert.ok(runtime.includes("function fruitPlantHabitatSuitable(block,plantId)"));
  assert.ok(runtime.includes('profile?.kind!=="waterlogged_berry_bush"'));
  const habitatStart=runtime.indexOf("function fruitPlantHabitatSuitable(block,plantId)");
  const habitatEnd=runtime.indexOf("\\nfunction fruitPlantClimate",habitatStart);
  const habitatSource=runtime.slice(habitatStart,habitatEnd);
  assert.match(habitatSource,/\[\[1,0,0\],\[-1,0,0\],\[0,0,1\],\[0,0,-1\],\[0,1,0\],\[0,-1,0\]\]/,"cranberry habitat must inspect all six adjacent block faces");
  assert.ok(runtime.includes('["minecraft:water","minecraft:flowing_water"].includes(adjacent?.typeId)'));
  assert.ok(runtime.includes('"requires_waterlogged_habitat"'));
  assert.ok(runtime.includes('"tfc:plant/banana_plant"'));
});

test("mature fruit tree saplings generate species-mapped trunks and canopies", () => {
  assert.ok(runtime.includes("const FRUIT_TREE_WOOD=Object.freeze({"));
  assert.ok(runtime.includes("function growFruitTreeStructure(block,treeId)"));
  assert.ok(runtime.includes("minecraft:cherry_log"));
  assert.ok(runtime.includes("minecraft:oak_log"));
  assert.ok(runtime.includes("minecraft:jungle_log"));
  assert.ok(runtime.includes("minecraft:acacia_log"));
  assert.ok(runtime.includes("minecraft:birch_log"));
  assert.ok(runtime.includes("minecraft:dark_oak_log"));
  assert.ok(runtime.includes('if(state.status==="mature"){if(growFruitTreeBranchStructure(block,treeId))writeWorldState(key,null);return;}'));
  assert.ok(runtime.includes('周囲に空間がないため、樹木化を保留しています。'));
  for (const id of ["cherry","green_apple","lemon","olive","orange","peach","plum","red_apple"]) {
    assert.match(runtime, new RegExp(id + ':\\["minecraft:'));
  }
});

test("all eight fruit tree canopies use harvestable seasonal fruit leaves", () => {
  const woodMappings = runtime.slice(runtime.indexOf("const FRUIT_TREE_WOOD"), runtime.indexOf("function growFruitTreeStructure"));
  for (const id of fruitTrees) {
    const blockPath = new URL("packs/behavior_pack/blocks/plant_" + id + "_leaves.json", root);
    assert.equal(existsSync(blockPath), true, id + " fruit leaves missing");
    const block = JSON.parse(readFileSync(blockPath, "utf8"))["minecraft:block"];
    assert.equal(block.description.identifier, "tfc:plant/" + id + "_leaves");
    assert.equal(block.components["tfc:fruit_plant"].plantId, id);
    assert.equal(block.description.states["tfc:lifecycle"].includes("fruiting"), true);
    assert.deepEqual(block.description.states["tfc:fruit_count"], { values: { min: 0, max: 64 } }, id + " leaf fruit-count state");
    assert.equal(block.components["minecraft:tick"].looping, true, id + " seasonal leaf tick loops");
    assert.ok(woodMappings.includes('tfc:plant/' + id + '_leaves'), id + " tree canopy mapping missing");
  }
  assert.ok(runtime.includes("function fruitPlantInteract(player,block,params={})"));
  assert.ok(runtime.includes("harvestFruitPlant(state,world.getDay(),harvestYield)"));
  assert.ok(runtime.includes('permutation.withState("tfc:lifecycle",state.lifecycle).withState("tfc:fruit_count",state.fruitCount)'));
  assert.ok(runtime.includes('onTick:a=>fruitPlantTick(a.block,a.params??{}),onPlayerInteract:a=>fruitPlantInteract(a.player,a.block,a.params??{})'));
});

test("fruit tree structure placement snapshots and restores blocks on partial failure", () => {
  const start = runtime.indexOf("function growFruitTreeStructure(block,treeId){");
  const end = runtime.indexOf("\nfunction fruitTreeSaplingBranchSupport", start);
  const helper = runtime.slice(start, end);
  assert.ok(helper.includes("const placements=[],placed=[]"));
  assert.ok(helper.includes("const baseLog=logPositions.find(p=>p.y===0)"));
  assert.ok(helper.includes("placements.push({block:saplingBlock,type:logId,rollbackType:block.typeId})"));
  assert.ok(helper.includes('placements.push({block:target,type:p.type,rollbackType:"minecraft:air"})'));
  assert.ok(helper.includes("for(const placement of placements)"));
  assert.ok(helper.includes("placed.push(placement)"));
  assert.ok(helper.includes("placed[i].block.setType(placed[i].rollbackType)"));
  assert.ok(helper.indexOf("placed.push(placement)")<helper.indexOf("placement.block.setType(placement.type)"),"register rollback before attempting mutation");
  assert.ok(helper.indexOf("placements.push({block:target")<helper.indexOf("for(const placement of placements)"));
  assert.ok(!helper.includes("dimension.getBlock({x:base.x+p.x,y:base.y+p.y,z:base.z+p.z}).setType"));
  assert.ok(helper.includes("fruit tree rollback failed"));
  assert.ok(helper.indexOf("placements.push({block:target,type:p.type})")<helper.indexOf("for(const placement of placements)"));
  assert.ok(!helper.includes("dimension.getBlock({x:base.x+p.x,y:base.y+p.y,z:base.z+p.z}).setType"));
});

test("breaking a fruit tree leaf clears its saved seasonal fruit state without dropping a leaf block", () => {
  assert.ok(runtime.includes("const TFC_FRUIT_TREE_LEAF_BLOCKS=Object.freeze"));
  assert.ok(runtime.includes("if(TFC_FRUIT_TREE_LEAF_BLOCKS.includes(brokenId))"));
  assert.ok(runtime.includes('world.setDynamicProperty(posKey(event.block,"fruit_plant_state"),undefined)'));
  const branchStart = runtime.indexOf("if(TFC_FRUIT_TREE_LEAF_BLOCKS.includes(brokenId))");
  const branch = runtime.slice(branchStart, runtime.indexOf("\n try{", branchStart));
  assert.ok(!branch.includes("spawnItem"));
});

test("fruit tree growth requires dry air clearance and includes rollback snapshots", () => {
  const start = runtime.indexOf("function growFruitTreeStructure(block,treeId){");
  const end = runtime.indexOf("\nfunction fruitTreeSaplingBranchSupport", start);
  const helper = runtime.slice(start, end);
  assert.ok(helper.includes("if(!target||!target.isAir)return false"));
  assert.ok(!helper.includes("target.isLiquid"));
  assert.ok(helper.includes("placed[i].block.setType(placed[i].rollbackType)"));
  assert.ok(helper.includes("const logPositions="));
  assert.ok(helper.includes("const leafPositions="));
});


test("all eight fruit tree leaf blocks are non-solid while remaining interactable harvest targets", () => {
  for (const id of fruitTrees) {
    const blockPath = new URL("packs/behavior_pack/blocks/plant_" + id + "_leaves.json", root);
    const block = JSON.parse(readFileSync(blockPath, "utf8"))["minecraft:block"];
    assert.equal(block.components["minecraft:collision_box"], false, id + " leaves should not block player movement");
    assert.equal(block.components["tfc:fruit_plant"].plantId, id);
    assert.ok(block.components["minecraft:tick"], id + " seasonal lifecycle tick missing");
    assert.equal(block.description.states["tfc:lifecycle"].includes("fruiting"), true);
  }
});


test("fruit tree wood mapping is valid JavaScript data for all eight species", () => {
  const start = runtime.indexOf("const FRUIT_TREE_WOOD=Object.freeze(");
  const end = runtime.indexOf("\n});", start);
  assert.ok(start >= 0 && end > start, "fruit tree wood map exists");
  const expression = runtime.slice(start + "const FRUIT_TREE_WOOD=Object.freeze(".length, end + 2);
  const mapping = Function("return (" + expression + ")")();
  assert.deepEqual(Object.keys(mapping).sort(), fruitTrees.slice().sort());
  for (const [id, pair] of Object.entries(mapping)) {
    assert.equal(pair.length, 2, id + " has log and leaf mapping");
    assert.ok(pair[0].startsWith("minecraft:"), id + " log identifier");
    assert.equal(pair[1], "tfc:plant/" + id + "_leaves", id + " leaf identifier");
  }
});


test("banana bunch yield is delivered atomically through the shared fruit harvest path", () => {
  assert.ok(runtime.includes("const harvestYield=Math.max(1,Math.floor(Number(profile.harvestYield)||1));"));
  assert.ok(runtime.includes("harvestFruitPlant(state,world.getDay(),harvestYield)"));
  assert.ok(runtime.includes("give(player,profile.product,harvestYield)"));
  assert.ok(runtime.includes('profile.product+"を"+harvestYield+"個収穫しました。"'));
  const profileSource = readFileSync(new URL("packs/behavior_pack/scripts/core/fruit-plant-profiles.mjs", root), "utf8");
  assert.match(profileSource, /"banana"\s*:\s*\{[\s\S]*?"harvestYield": 3/);
});


test("banana plant exposes and synchronizes a dedicated seasonal bunch-stage state", () => {
  const blockPath = new URL("packs/behavior_pack/blocks/plant_banana_plant.json", root);
  const block = JSON.parse(readFileSync(blockPath, "utf8"))["minecraft:block"];
  assert.deepEqual(block.description.states["tfc:banana_bunch_stage"], ["none", "developing", "flowering", "ripe"]);
  assert.ok(runtime.includes('if(state.plantId==="banana"){'));
  assert.ok(runtime.includes('const stage=({dormant:"none",healthy:"developing",flowering:"flowering",fruiting:"ripe"})[state.lifecycle]??"none";'));
  assert.ok(runtime.includes('permutation.withState("tfc:banana_bunch_stage",stage)'));
});


test("all eight fruit tree species have distinct valid canopy layouts", async () => {
  const { getFruitTreeStructureLayout } = await import("../packs/behavior_pack/scripts/core/fruit-tree-structure.mjs");
  const ids = ["cherry", "green_apple", "lemon", "olive", "orange", "peach", "plum", "red_apple"];
  const signatures = new Set();
  for (const id of ids) {
    const layout = getFruitTreeStructureLayout(id);
    assert.equal(layout.trunk.length, 6, id + " trunk");
    assert.equal(layout.branches.length, 12, id + " branches");
    assert.ok(layout.leaves.length >= 5, id + " canopy");
    const key = p => p.x + "," + p.y + "," + p.z;
    const logKeys = new Set([...layout.trunk, ...layout.branches].map(key));
    const leafKeys = layout.leaves.map(key);
    assert.equal(new Set(leafKeys).size, leafKeys.length, id + " unique leaf positions");
    assert.equal(leafKeys.some(k => logKeys.has(k)), false, id + " leaves do not overlap logs");
    for (const p of layout.leaves) {
      assert.ok(leafKeys.includes(key({ ...p, x: -p.x })), id + " x symmetry");
      assert.ok(leafKeys.includes(key({ ...p, z: -p.z })), id + " z symmetry");
    }
    signatures.add(JSON.stringify(layout));
  }
  assert.ok(signatures.size >= 3, "species groups should have visibly different silhouettes");
  assert.throws(() => getFruitTreeStructureLayout("unknown"), RangeError);
  assert.ok(runtime.includes("getFruitTreeStructureLayout(treeId)"));
});



test("fruit bush breaking uses the shared drop fallback and cleans metadata independently", () => {
  const start = runtime.indexOf("world.afterEvents.playerBreakBlock.subscribe(event=>{");
  const end = runtime.indexOf('if(TFC_FRUIT_TREE_LEAF_BLOCKS.includes(brokenId))', start);
  const section = runtime.slice(start, end);
  assert.ok(section.includes("spawnBreakDrop(player,brokenId,1,event.block.location)"),
    "fruit bush drops must use the inventory fallback when world item spawning fails");
  assert.ok(section.includes('world.setDynamicProperty(posKey(event.block,"fruit_plant_state"),undefined)'),
    "fruit bush state metadata must still be cleaned independently");
  assert.ok(section.indexOf("spawnBreakDrop(") < section.indexOf("try{world.setDynamicProperty"),
    "metadata cleanup must not be inside the item-spawn try/catch");
});

test("berry bush spreading safely skips unloaded neighboring chunks and preserves the source bush", () => {
  const start = runtime.indexOf("function trySpreadBerryBush(block,plantId,profile,state){");
  const end = runtime.indexOf("\nfunction fruitPlantTick", start);
  const helper = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start, "berry spread helper must exist");

  const horizontalStart = helper.indexOf("for(const [dx,dz] of dirs)");
  const verticalStart = helper.indexOf("if(height<profile.maxHeight)", horizontalStart);
  const horizontalLoop = helper.slice(horizontalStart, verticalStart);
  assert.ok(horizontalStart >= 0 && verticalStart > horizontalStart);
  assert.ok(horizontalLoop.includes("try{"));
  assert.ok(horizontalLoop.includes("block.dimension.getBlock("));
  assert.ok(horizontalLoop.includes("}catch{}"));
  assert.ok(horizontalLoop.includes("target.below()"));

  const verticalGrowth = helper.slice(verticalStart);
  assert.ok(verticalGrowth.includes("try{"));
  assert.ok(verticalGrowth.includes("getBlock("));
  assert.ok(verticalGrowth.includes("}catch{}"));
  assert.ok(helper.includes("if(candidates.length===0)return false"));
  assert.ok(helper.includes("candidates[Math.floor(Math.random()*candidates.length)].setType(bushId);return true"));
  assert.ok(helper.includes('console.warn("[TFC-Bedrook] berry bush spread deferred:",plantId,error)'));
});


test("fruit tree growth preflights every chunk-boundary target before mutating any block", () => {
  const start = runtime.indexOf("function growFruitTreeStructure(block,treeId){");
  const end = runtime.indexOf("\nfunction fruitTreeSaplingBranchSupport", start);
  const helper = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start);

  const resolveTargets = helper.indexOf("for(const p of positions)");
  const firstMutation = helper.indexOf("placement.block.setType(placement.type)");
  const rollback = helper.indexOf("for(let i=placed.length-1;i>=0;i--)");

  assert.ok(resolveTargets >= 0 && firstMutation > resolveTargets,
    "all trunk, branch and leaf block handles must be resolved before placement starts");
  assert.ok(helper.indexOf("if(!target||!target.isAir)return false") < firstMutation,
    "an unavailable or obstructed target must abort before any mutation");
  assert.ok(helper.indexOf("placements.push({block:target,type:p.type,rollbackType:\"minecraft:air\"})") < firstMutation);
  assert.ok(rollback > firstMutation);
  assert.ok(helper.slice(rollback).includes("placed[i].block.setType(placed[i].rollbackType)"),
    "partial placement failures must roll back using saved block handles");
  assert.ok(!helper.slice(rollback).includes("dimension.getBlock("),
    "rollback must not re-query a possibly unloaded chunk");
});

test("fruit-tree sapling and branch climate use TFC annual mean temperature at the tree stem", () => {
  assert.ok(runtime.includes("function fruitTreeAverageTemperatureAt(dimension,location)"));
  assert.ok(runtime.includes("adjustTfcAverageTemperatureForElevation(location.y,biomeClimate.meanAnnualTempC)"));
  assert.ok(runtime.includes("function fruitTreeSaplingStemPosition(block)"));
  assert.ok(runtime.includes("function fruitTreeSaplingClimate(block,treeId)"));
  assert.ok(runtime.includes("const climate=fruitTreeSaplingClimate(block,treeId)"));
  assert.ok(runtime.includes("const temperatureC=fruitTreeAverageTemperatureAt(dimension,stemPos)"));
  assert.ok(runtime.includes("const rootPos={x:stemPos.x,y:stemPos.y-1,z:stemPos.z}"));
});

test("fruit-tree sapling stem lookup defers unavailable or disconnected branch data", () => {
  const start = runtime.indexOf("function fruitTreeSaplingStemPosition(block){");
  const end = runtime.indexOf("\nfunction fruitTreeSaplingClimate", start);
  const helper = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.ok(helper.includes("try{below=block.dimension.getBlock("));
  assert.ok(helper.includes("if(!below)return null"));
  assert.ok(helper.includes("try{branch=block.dimension.getBlock(cursor);}catch{return null;}"));
  assert.ok(helper.includes("return null;"));
});
