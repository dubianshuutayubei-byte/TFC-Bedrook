import test from "node:test";
import assert from "node:assert/strict";
import { getFaunaHurtFleeSpecies, shouldFaunaFleeWhenHurt } from "../packs/behavior_pack/scripts/core/fauna-hurt-response-service.mjs";

test("official PreyAi classes flee with nearby herd members after damage",()=>{
 const expected=["alpaca","bongo","caribou","chicken","cow","deer","duck","gazelle","goat","grouse","musk_ox","peafowl","pheasant","pig","quail","sheep","turkey","yak"];
 assert.deepEqual(getFaunaHurtFleeSpecies(),expected);
 for(const species of expected)assert.equal(shouldFaunaFleeWhenHurt(species),true,species);
});

test("predators, ramming prey, fish and vanilla adapters are not assigned the PreyAi herd response",()=>{
 for(const species of ["bison","boar","moose","wildebeest","black_bear","crocodile","salmon","turtle","horse","donkey","rabbit","camel"])assert.equal(shouldFaunaFleeWhenHurt(species),false,species);
 assert.equal(shouldFaunaFleeWhenHurt(null),false);
});
