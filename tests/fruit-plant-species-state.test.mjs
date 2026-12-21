import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const runtime = readFileSync(
  new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url),
  "utf8"
);

test("fruit plant tick resets persisted seasonal state when the species changes", () => {
  const start = runtime.indexOf("function fruitPlantTick(block,params={})");
  const end = runtime.indexOf("\\nfunction fruitPlantInteract", start);
  const body = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(body, /const stateMatchesPlant=raw\\?\\.plantId===plantId/);
  assert.match(body, /let state=stateMatchesPlant\\?raw:createFruitPlantState\\(plantId/);
  assert.ok(body.indexOf("stateMatchesPlant") < body.indexOf("advanceFruitPlantState"));
  assert.match(body, /!stateMatchesPlant\\|\\|advanced\\.changed/);
});

test("fruit plant interaction resets stale species state before climate and harvest checks", () => {
  const start = runtime.indexOf("function fruitPlantInteract(player,block,params={})");
  const end = runtime.indexOf("\\nconst processedWildCropChunks", start);
  const body = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(body, /const stateMatchesPlant=raw\\?\\.plantId===plantId/);
  assert.match(body, /let state=stateMatchesPlant\\?raw:createFruitPlantState\\(plantId/);
  assert.ok(body.indexOf("stateMatchesPlant") < body.indexOf("advanceFruitPlantState"));
  assert.match(body, /if\\(!stateMatchesPlant\\|\\|advanced\\.changed\\)/);
});

test("fruit tree sapling tick resets persisted state when the tree species changes", () => {
  const start = runtime.indexOf("function fruitTreeSaplingTick(block,params={})");
  const end = runtime.indexOf("\\nfunction fruitTreeSaplingInteract", start);
  const body = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(body, /const stateMatchesTree=raw\\?\\.treeId===treeId/);
  assert.match(body, /let state=stateMatchesTree\\?raw:createFruitTreeSaplingState\\(treeId/);
  assert.ok(body.indexOf("stateMatchesTree") < body.indexOf("advanceFruitTreeSaplingState"));
  assert.match(body, /!stateMatchesTree\\|\\|advanced\\.changed/);
});

test("fruit tree sapling interaction resets persisted state when the tree species changes", () => {
  const start = runtime.indexOf("function fruitTreeSaplingInteract(player,block,params={})");
  const end = runtime.indexOf("\\nfunction trySpreadBerryBush", start);
  const body = runtime.slice(start, end);
  assert.ok(start >= 0 && end > start);
  assert.match(body, /const stateMatchesTree=raw\\?\\.treeId===treeId/);
  assert.match(body, /const state=stateMatchesTree\\?raw:createFruitTreeSaplingState\\(treeId/);
  assert.ok(body.indexOf("stateMatchesTree") < body.indexOf("advanceFruitTreeSaplingState"));
  assert.match(body, /!stateMatchesTree\\|\\|advanced\\.changed/);
});
