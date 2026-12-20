import test from "node:test";
import assert from "node:assert/strict";
import { isStationJobDue, getPendingStationOutputs, markStationOutputDelivered, markStationJobRecoverable, calculateStationFoodFreshness, advanceStationFoodFreshness } from "../packs/behavior_pack/scripts/core/station-job-service.mjs";
import { readStackFreshness, writeStackFreshness } from "../packs/behavior_pack/scripts/core/food-stack-service.mjs";

test("station jobs are due only after their end time", () => {
  const job = { status: "running", endsAt: 500 };
  assert.equal(isStationJobDue(job, 499), false);
  assert.equal(isStationJobDue(job, 500), true);
  assert.equal(isStationJobDue({ ...job, status: "complete" }, 900), false);
});

test("delivered outputs are excluded from recovery retries", () => {
  const job = { status: "delivering", outputs: { "tfc:copper_ingot": 2, "tfc:copper_sheet": 1 }, deliveredOutputs: { "tfc:copper_ingot": true } };
  assert.deepEqual(getPendingStationOutputs(job), [["tfc:copper_sheet", 1]]);
});

test("marking an output delivered preserves other job data", () => {
  const job = { status: "running", recipeId: "copper", outputs: { "tfc:copper_ingot": 1 }, playerId: "p1" };
  const next = markStationOutputDelivered(job, "tfc:copper_ingot");
  assert.equal(next.status, "delivering");
  assert.equal(next.deliveredOutputs["tfc:copper_ingot"], true);
  assert.equal(next.playerId, "p1");
  assert.deepEqual(job.deliveredOutputs, undefined);
  assert.throws(() => markStationOutputDelivered(job, "tfc:unknown"), /unknown station output/);
});

test("failed station delivery remains recoverable", () => {
  const job = { status: "delivering", outputs: {}, deliveredOutputs: { "tfc:copper_ingot": true } };
  const next = markStationJobRecoverable(job);
  assert.equal(next.status, "ready_to_claim");
  assert.equal(next.deliveredOutputs["tfc:copper_ingot"], true);
});

test("station food output freshness is the weighted freshness of consumed edible inputs",async()=>{
 const stacks=[
  {typeId:"tfc:food/blackberry",amount:2,freshness:80},
  {typeId:"tfc:salt",amount:1,freshness:100},
  {typeId:"tfc:food/blackberry",amount:3,freshness:40}
 ];
 assert.equal(calculateStationFoodFreshness(stacks,{"tfc:food/blackberry":4,"tfc:salt":1},["tfc:food/blackberry"]),60);
 assert.equal(calculateStationFoodFreshness(stacks,{"tfc:food/blackberry":6},["tfc:food/blackberry"]),null);
 assert.equal(calculateStationFoodFreshness(stacks,{"tfc:salt":1},["tfc:food/blackberry"]),undefined);
});

test("spoiled edible ingredients are detected only when consumed by the recipe",()=>{
 const spoiled=[{typeId:"tfc:food/apple",amount:1,lore:writeStackFreshness([],0,0),baseDecayPerHour:0}];
 const result=advanceStationFoodFreshness(spoiled,{"tfc:food/apple":1},["tfc:food/apple"],0);
 assert.equal(result.spoiledInput,true);
 const unrelated=advanceStationFoodFreshness([...spoiled,{typeId:"tfc:food/apple",amount:1,lore:writeStackFreshness([],100,0)}],{"tfc:food/apple":1},["tfc:food/apple"],0);
 assert.equal(unrelated.spoiledInput,true);
 const freshFirst=[{typeId:"tfc:food/apple",amount:1,lore:writeStackFreshness([],100,0)},{typeId:"tfc:food/apple",amount:1,lore:writeStackFreshness([],0,0)}];
 assert.equal(advanceStationFoodFreshness(freshFirst,{"tfc:food/apple":1},["tfc:food/apple"],0).spoiledInput,false);
});
test("station freshness is advanced to processing start before weighted output freshness is captured",async()=>{
 const stacks=[{typeId:"tfc:food/apple",amount:2,lore:writeStackFreshness([],100,0),baseDecayPerHour:10}];
 const result=advanceStationFoodFreshness(stacks,{"tfc:food/apple":1},["tfc:food/apple"],36000,{temperatureC:20});
 assert.equal(result.freshness,95);
 assert.equal(result.stacks[0].freshness,95);
 assert.equal(result.stacks[0].lastTick,36000);
 assert.equal(readStackFreshness(result.stacks[0].lore).freshness,95);
});
