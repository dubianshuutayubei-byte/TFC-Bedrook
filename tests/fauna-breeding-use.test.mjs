import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  advanceAnimalFamiliarityDecay,
  canLayEgg,
  canProduce,
  recordBreedingUse,
  recordEggLaid,
  recordProduct,
  beginPregnancy
} from "../packs/behavior_pack/scripts/core/fauna-service.mjs";

const runtime = readFileSync(
  new URL("../packs/behavior_pack/scripts/gameplay-runtime.js", import.meta.url),
  "utf8"
);

test("TFC breeding adds five uses to the male parent only", () => {
  const male = recordBreedingUse(
    { species: "cow", sex: "male", uses: 10, oldDay: -1 },
    200,
    { maxUses: 128, useCost: 5, oldDayDelay: 2 }
  );
  assert.equal(male.uses, 15);
  assert.equal(male.oldDay, -1);
  assert.match(runtime, /state=started\.animal;/);
  assert.match(runtime, /recordBreedingUse\(\{\.\.\.other,lastBreedAt:breedingTime\},breedingTime/);
  assert.doesNotMatch(runtime, /recordBreedingUse\(started\.animal/);
});

test("reaching the uses-to-elderly threshold does not schedule old age", () => {
  const animal = recordBreedingUse(
    { species: "donkey", sex: "male", uses: 55, oldDay: -1 },
    200,
    { maxUses: 60, useCost: 5, oldDayDelay: 3 }
  );
  assert.equal(animal.uses, 60);
  assert.equal(animal.oldDay, -1);
});

test("exceeding the uses-to-elderly threshold schedules old age", () => {
  const animal = recordBreedingUse(
    { species: "donkey", sex: "male", uses: 60, oldDay: -1 },
    200,
    { maxUses: 60, useCost: 5, oldDayDelay: 3 }
  );
  assert.equal(animal.uses, 65);
  assert.equal(animal.oldDay, 203);
});

test("the exact use threshold still permits animal products before old age is scheduled", () => {
  const animal = { lifeStage: "adult", ageDays: 100, familiarity: 30, health: 100,
    hunger: 0, thirst: 0, uses: 60, oldDay: -1, lastProductAt: 0 };
  assert.equal(canProduce(animal, {
    requiredFamiliarity: 15, cooldownDays: 0, currentDay: 10,
    minimumAgeDays: 1, minimumHealth: 40, maxUses: 60
  }), true);
});

test("egg laying uses the same inclusive threshold rule", () => {
  const hen = { lifeStage: "adult", sex: "female", ageDays: 30, familiarity: 30,
    health: 100, hunger: 0, thirst: 0, uses: 100, oldDay: -1,
    lastFedDay: 10, lastEggAt: -1, isAlive: true };
  assert.equal(canLayEgg(hen, { currentDay: 10, maxUses: 100 }), true);
});

test("product and egg use counters schedule old age only after exceeding the limit", () => {
  const product = recordProduct(
    { uses: 60, oldDay: -1 }, 200, { maxUses: 60, oldDayDelay: 2 }
  );
  const egg = recordEggLaid(
    { uses: 100, oldDay: -1 }, 200, { maxUses: 100, oldDayDelay: 2 }
  );
  assert.equal(product.uses, 61);
  assert.equal(product.oldDay, 202);
  assert.equal(egg.uses, 101);
  assert.equal(egg.oldDay, 202);
});

test("invalid breeding timestamps do not mutate the animal", () => {
  const original = { species: "sheep", sex: "male", uses: 12, oldDay: -1 };
  const result = recordBreedingUse(original, Number.NaN, { maxUses: 60, useCost: 5 });
  assert.equal(result.uses, 12);
  assert.equal(result.oldDay, -1);
});

test("familiarity decay observes TFC's two-day grace period", () => {
  const animal = { familiarity: 20, lastFamiliarityDecay: 0 };
  assert.equal(advanceAnimalFamiliarityDecay(animal, 2).familiarity, 20);
  assert.equal(advanceAnimalFamiliarityDecay(animal, 2.5).familiarity, 18);
});

test("familiarity decay advances in whole days and preserves fractional time", () => {
  const first = advanceAnimalFamiliarityDecay(
    { familiarity: 20, lastFamiliarityDecay: 0 }, 2.5
  );
  assert.equal(first.familiarity, 18);
  assert.equal(first.lastFamiliarityDecay, 1);
  const second = advanceAnimalFamiliarityDecay(first, 3.2);
  assert.equal(second.familiarity, 16);
  assert.equal(second.lastFamiliarityDecay, 2);
});


test("breeding records mating time without rewriting the actual feeding history", () => {
  const female = {
    species: "cow", sex: "female", lifeStage: "adult", ageDays: 100,
    familiarity: 50, health: 100, hunger: 0, thirst: 0,
    lastFedAt: 199.8, lastFedDay: 199, lastBreedAt: 100,
    pregnancyDays: 0, fertilized: false
  };
  const male = {
    species: "cow", sex: "male", lifeStage: "adult", ageDays: 100,
    familiarity: 50, health: 100, hunger: 0, thirst: 0,
    lastFedAt: 199.8, lastFedDay: 199, lastBreedAt: 100,
    pregnancyDays: 0, fertilized: false
  };
  const result = beginPregnancy(female, male, {
    currentDay: 200, currentTime: 200.5,
    adultAgeDays: 10, requiredFamiliarity: 30,
    breedingCooldownDays: 1
  });
  assert.equal(result.started, true);
  assert.equal(result.animal.lastFedAt, 199.8);
  assert.equal(result.animal.lastFedDay, 199);
  assert.equal(result.animal.lastBreedAt, 200.5);
});

test("nest-box breeding pair scan defers safely when sex state cannot be saved",()=>{
 const start=runtime.indexOf("function nearbyBreedingPair(");
 const end=runtime.indexOf("function nestBoxTick",start);
 const section=runtime.slice(start,end);
 assert.ok(start>=0&&end>start);
 assert.match(section,/if\(!saveAnimal\(entity,state\)\)\{state=originalState;console\.warn/);
 assert.match(section,/return false;/);
 assert.doesNotMatch(section,/player\.sendMessage/);
});

test("breeding pair persistence uses a durable recoverable journal",()=>{
  assert.match(runtime,/function commitBreedingTransaction\(female,male,femaleState,maleState\)/);
  assert.match(runtime,/female\.setDynamicProperty\("tfc:breeding_transaction",JSON\.stringify\(journal\)\)/);
  assert.match(runtime,/function recoverPendingBreedingTransaction\(entity\)/);
  assert.match(runtime,/recoverPendingBreedingTransaction\(entity\)/);
  assert.match(runtime,/if\(!commitBreedingTransaction\(entity,partner,started\.animal,updatedPartner\)\)break;/);
  assert.doesNotMatch(runtime,/breeding rollback deferred: female state could not be restored/);
});

test("breeding journal recovery searches the dimension for its exact partner instead of stranding distant partners",()=>{
 const start=runtime.indexOf("function recoverPendingBreedingTransaction(entity)");
 const end=runtime.indexOf("function commitBreedingTransaction",start);
 const code=runtime.slice(start,end);
 assert.match(code,/entity\.dimension\.getEntities\(\{type:journal\.partnerTypeId\}\)\.find\(candidate=>candidate\.id===journal\.partnerId\)/);
 assert.doesNotMatch(code,/maxDistance:16/);
});
