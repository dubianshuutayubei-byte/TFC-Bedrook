import test from "node:test";
import assert from "node:assert/strict";
import { advanceStackFreshness, copyStackFreshnessForSplit, mergeStackFreshness, readStackFreshness, readStackPreservation, writeStackFreshness } from "../packs/behavior_pack/scripts/core/food-stack-service.mjs";

test("freshness metadata stays with the stack lore and preserves unrelated lore",()=>{
 const lore=writeStackFreshness(["品質: 上質"],72.4,1200);
 assert.equal(readStackFreshness(lore).freshness,72.4);
 assert.equal(readStackFreshness(lore).lastTick,1200);
 assert.ok(lore.includes("品質: 上質"));
 assert.ok(lore.some(line=>line.startsWith("鮮度: ")));
});
test("food stack freshness decays from its own saved tick",()=>{
 const first=writeStackFreshness([],100,72000);
 const next=advanceStackFreshness(first,144000,{temperatureC:20,baseDecayPerHour:10});
 assert.equal(next.elapsedTicks,72000);
 assert.equal(next.food.freshness,90);
 assert.equal(readStackFreshness(next.lore).lastTick,144000);
});
test("new stacks begin fresh and do not instantly decay",()=>{
 const result=advanceStackFreshness([],72000,{temperatureC:20,baseDecayPerHour:10});
 assert.equal(result.food.freshness,100);
 assert.equal(readStackFreshness(result.lore).lastTick,72000);
});
test("invalid or negative stack metadata safely defaults to fresh",()=>{
 assert.equal(readStackFreshness(["§0TFCFRESH:bad"]).freshness,100);
 assert.equal(readStackFreshness([]).freshness,100);
});

test("brined and pickled traits reduce food freshness decay",()=>{
 const brined=writeStackFreshness(["§0TFCBARRELTRAITS:[\"brined\"]"],100,72000);
 const pickled=writeStackFreshness(["§0TFCBARRELTRAITS:[\"brined\",\"pickled\"]"],100,72000);
 const plain=writeStackFreshness([],100,72000);
 const env={temperatureC:20,baseDecayPerHour:10};
 const plainNext=advanceStackFreshness(plain,144000,env);
 const brinedNext=advanceStackFreshness(brined,144000,env);
 const pickledNext=advanceStackFreshness(pickled,144000,env);
 assert.ok(brinedNext.food.freshness>plainNext.food.freshness);
 assert.ok(pickledNext.food.freshness>brinedNext.food.freshness);
});

test("freshness updates preserve barrel treatment traits in lore",()=>{
 const brined=writeStackFreshness(["品質: 上質",'§0TFCBARRELTRAITS:["brined","pickled"]'],73.25,1200);
 const advanced=advanceStackFreshness(brined,1200,{temperatureC:20,baseDecayPerHour:10});
 assert.equal(readStackPreservation(advanced.lore),"pickled");
 assert.ok(advanced.lore.includes('§0TFCBARRELTRAITS:["brined","pickled"]'));
 assert.ok(advanced.lore.includes("品質: 上質"));
 const rewritten=writeStackFreshness(advanced.lore,advanced.food.freshness,2400);
 assert.equal(readStackPreservation(rewritten),"pickled");
 assert.equal(readStackFreshness(rewritten).lastTick,2400);
});
test("barrel traits are translated into food preservation methods",()=>{
 assert.equal(readStackPreservation(["§0TFCBARRELTRAITS:[\"brined\"]"]),"salted");
 assert.equal(readStackPreservation(["§0TFCBARRELTRAITS:[\"pickled\"]"]),"pickled");
 assert.equal(readStackPreservation([]),"none");
});

test("split food stacks retain identical freshness metadata",()=>{
 const source=writeStackFreshness(["品質: 上質"],61.5,1200);
 const split=copyStackFreshnessForSplit(source,8400,{temperatureC:20,baseDecayPerHour:10});
 assert.equal(readStackFreshness(split.firstLore).freshness,readStackFreshness(split.secondLore).freshness);
 assert.equal(readStackFreshness(split.firstLore).lastTick,8400);
 assert.ok(split.firstLore.includes("品質: 上質"));
});
test("merge freshness is amount-weighted and rejects different preservation",()=>{
 const fresh=writeStackFreshness([],100,72000),aged=writeStackFreshness([],50,72000);
 const merged=mergeStackFreshness(fresh,3,aged,1,72000);
 assert.equal(merged.ok,true);
 assert.equal(merged.freshness,87.5);
 const brined=writeStackFreshness(['§0TFCBARRELTRAITS:["brined"]'],80,72000);
 assert.equal(mergeStackFreshness(fresh,1,brined,1,72000).reason,"different_preservation");
});
test("freshness clock never moves backwards",()=>{
 const source=writeStackFreshness([],80,9000);
 const result=advanceStackFreshness(source,1000,{temperatureC:20,baseDecayPerHour:10});
 assert.equal(result.elapsedTicks,0);
 assert.equal(readStackFreshness(result.lore).lastTick,9000);
 assert.equal(result.food.freshness,80);
});


test("freshness metadata rejects numeric overflow and write sanitizes non-finite values",()=>{
 const overflow="§0TFCFRESH:"+("9".repeat(400))+":1200";
 assert.deepEqual(readStackFreshness([overflow]),{freshness:100,lastTick:undefined});
 const written=writeStackFreshness([],Number.NaN,Number.POSITIVE_INFINITY);
 assert.deepEqual(readStackFreshness(written),{freshness:100,lastTick:0});
});
test("freshness merge rejects unsafe integer stack amounts",()=>{
 const a=writeStackFreshness([],100,100),b=writeStackFreshness([],100,100);
 assert.equal(mergeStackFreshness(a,Number.MAX_SAFE_INTEGER+1,b,1,100).reason,"invalid_amount");
});
