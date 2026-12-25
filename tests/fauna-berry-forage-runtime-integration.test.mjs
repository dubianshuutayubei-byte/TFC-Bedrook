import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime=readFileSync(new URL("../packs/behavior_pack/scripts/gameplay-runtime.js",import.meta.url),"utf8");

test("fox berry forage is wired to the TFC berry-bush registry and mainhand slot",()=>{
 assert.ok(runtime.includes('import { EquipmentSlot, ItemStack, system, world } from "@minecraft/server"'));
 assert.ok(runtime.includes('import { getFoxForagePlantId } from "./core/fauna-berry-forage-service.mjs"'));
 assert.ok(runtime.includes("function tryFoxBerryForage(entity,block)"));
 assert.ok(runtime.includes('entity.getComponent("minecraft:equippable")'));
 assert.ok(runtime.includes("equipment.getEquipment(EquipmentSlot.Mainhand)"));
 assert.ok(runtime.includes("equipment.setEquipment(EquipmentSlot.Mainhand,new ItemStack(FRUIT_PLANT_PROFILES[plantId].product,1))"));
});

test("fox forage only consumes fruiting seasonal plants and commits plant state before equipping the berry",()=>{
 const start=runtime.indexOf("function tryFoxBerryForage(entity,block)");
 const end=runtime.indexOf("\nfunction syncFruitPlantBlock",start);
 const source=runtime.slice(start,end);
 assert.ok(source.includes("fruitPlantClimate(block,plantId)"));
 assert.ok(source.includes('advanced.state.lifecycle!=="fruiting"'));
 assert.ok(source.indexOf("writeWorldState(key,harvested.state)")<source.indexOf("equipment.setEquipment"));
 assert.ok(source.includes("fox berry forage rollback failed"));
 assert.ok(source.includes("writeWorldState(key,advanced.state)"),"failed equipment writes must restore the advanced current-season state");
 assert.ok(source.includes("syncFruitPlantBlock(block,harvested.state)"));
});

test("fox berry forage scan is species-gated, local, and cooldown-limited",()=>{
 assert.ok(runtime.includes('const isFoxForager=(profile.speciesId??entity.typeId.replace(/^tfc:/,""))==="fox"'));
 assert.ok(runtime.includes("if(isFoxForager&&getFoxForagePlantId(b.typeId))foxBerryCandidates.push(b)"));
 assert.ok(runtime.includes("forageNow-lastFoxBerryForage>=1200"));
 assert.ok(runtime.includes('berryBlock.permutation.getState("tfc:lifecycle")'));
});
