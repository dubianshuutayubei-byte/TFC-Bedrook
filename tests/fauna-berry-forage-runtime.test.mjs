import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const runtime=readFileSync(join(root,"packs/behavior_pack/scripts/gameplay-runtime.js"),"utf8");
const start=runtime.indexOf("function tryFoxBerryForage");
const end=runtime.indexOf("function syncFruitPlantBlock",start);
const forage=runtime.slice(start,end);

test("fox berry forage is connected only to registered TFC berry bushes",()=>{
 assert.match(runtime,/import \{ getFoxForagePlantId \} from "\.\/core\/fauna-berry-forage-service\.mjs"/);
 assert.match(forage,/getFoxForagePlantId\(block\?\.typeId\)/);
 assert.match(runtime,/isFoxForager=\(profile\.speciesId\?\?entity\.typeId\.replace\(\/\^tfc:\/,""\)\)==="fox"/);
 assert.match(runtime,/if\(isFoxForager&&getFoxForagePlantId\(b\.typeId\)\)foxBerryCandidates\.push\(b\)/);
});

test("foxes only harvest ripe bushes when empty-handed and climate is suitable",()=>{
 assert.ok(forage.indexOf('equipment.getEquipment(EquipmentSlot.Mainhand)')<forage.indexOf("harvestFruitPlant("));
 assert.match(forage,/if\(!equipment\|\|equipment\.getEquipment\(EquipmentSlot\.Mainhand\)\)return false/);
 assert.match(forage,/if\(!climate\.suitable\)return false/);
 assert.match(runtime,/if\(lifecycle!=="fruiting"\)continue/);
 assert.match(forage,/advanced\.state\.lifecycle!=="fruiting"\|\|advanced\.state\.fruitCount<1/);
});

test("fox forage persists harvest state before equipping food and rolls back on equip failure",()=>{
 const save=forage.indexOf("writeWorldState(key,harvested.state)");
 const equip=forage.indexOf("equipment.setEquipment(");
 const rollback=forage.indexOf("writeWorldState(key,advanced.state)");
 assert.ok(save>=0&&equip>save,"harvest state must persist before equipping the berry");
 assert.ok(rollback>equip,"failed equip must restore the advanced current-season state");
 assert.match(forage,/new ItemStack\(FRUIT_PLANT_PROFILES\[plantId\]\.product,1\)/);
});

test("fox berry scan has a dedicated cooldown and does not replace the shared graze action",()=>{
 assert.match(runtime,/tfc:fox_berry_forage_at/);
 assert.match(runtime,/forageNow-lastFoxBerryForage>=1200/);
 assert.match(runtime,/if\(!grazedThisTick&&groundForageProfile&&state\.hunger>=25/);
 assert.match(runtime,/const needsWater=state\.thirst>0,needsFood=state\.hunger>=25/);
});
