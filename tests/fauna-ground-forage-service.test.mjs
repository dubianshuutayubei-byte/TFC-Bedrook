import test from "node:test";
import assert from "node:assert/strict";
import { getFaunaGroundForageProfile, getFaunaGroundForageSpecies } from "../packs/behavior_pack/scripts/core/fauna-ground-forage-service.mjs";
import { buildFaunaAiAudit } from "../tools/audit-fauna-ai.mjs";

const expected=Object.freeze({
 chicken:{cooldownTicks:1600,hungerReduction:8},
 duck:{cooldownTicks:1600,hungerReduction:8},
 grouse:{cooldownTicks:1600,hungerReduction:8},
 peafowl:{cooldownTicks:1800,hungerReduction:7},
 pheasant:{cooldownTicks:1600,hungerReduction:8},
 quail:{cooldownTicks:1400,hungerReduction:8},
 turkey:{cooldownTicks:1800,hungerReduction:8}
});

test("ground-foraging bird profiles cover exactly the registered species",()=>{
 assert.deepEqual([...getFaunaGroundForageSpecies()].sort(),Object.keys(expected).sort());
});

test("each ground-foraging bird has bounded grass targets and a positive cooldown",()=>{
 for(const [species,values] of Object.entries(expected)){
  const profile=getFaunaGroundForageProfile(species);
  assert.ok(profile,species+" profile must exist");
  assert.deepEqual([...profile.blocks],["minecraft:short_grass","minecraft:tall_grass"]);
  assert.equal(profile.cooldownTicks,values.cooldownTicks);
  assert.equal(profile.hungerReduction,values.hungerReduction);
  assert.ok(profile.cooldownTicks>=1200&&profile.cooldownTicks<=2000);
  assert.ok(profile.hungerReduction>0&&profile.hungerReduction<=10);
 }
});

test("ground-foraging profile lookup rejects unknown species and cannot mutate shared data",()=>{
 assert.equal(getFaunaGroundForageProfile("unknown_bird"),null);
 const profile=getFaunaGroundForageProfile("chicken");
 assert.ok(Object.isFrozen(profile));
 assert.ok(Object.isFrozen(profile.blocks));
 assert.throws(()=>profile.blocks.push("minecraft:wheat"));
});

test("fauna AI audit reports ground-foraging behavior separately from diet data",()=>{
 const audit=buildFaunaAiAudit();
 assert.equal(audit.summary.groundForage,Object.keys(expected).length);
 for(const species of Object.keys(expected)){
  const entry=audit.species.find(item=>item.id===species);
  assert.ok(entry,species+" must remain in the official roster");
  assert.ok(entry.capabilities.includes("ground-forage"));
  assert.equal(entry.groundForage,true);
 }
});
